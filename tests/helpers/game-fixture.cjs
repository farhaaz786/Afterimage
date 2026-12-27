// Shared deterministic mocked DOM/canvas for gameplay tests.
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function boot(saved = {}, options = {}) {
  const file = process.env.AFTERIMAGE_TEST_HTML || path.join(__dirname, "../../index.html");
  const html = fs.readFileSync(file, "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const gradients = [];
  const gradientStops = [];
  const arcs = [];
  const paths = [];
  const ctx = new Proxy({
    createLinearGradient(...args) {
      return { args, stops:[], addColorStop(offset,color){ this.stops.push([offset,color]); } };
    },
    createRadialGradient(...args) {
      gradients.push(args);
      const stops = [];
      gradientStops.push(stops);
      return { addColorStop(offset, color) { stops.push([offset,color]); } };
    },
    arc(...args) { arcs.push(args); },
    fill() { paths.push(['fill',ctx.fillStyle]); },
    stroke() { paths.push(['stroke',ctx.strokeStyle]); }
  }, {
    get: (obj, prop) => obj[prop] ?? (() => {}),
    set: (obj, prop, val) => (obj[prop] = val, true)
  });
  const storage = options.storage ?? { ...saved };
  let blockedWrites=false;
  const listeners = new Map();
  const captures = new Set();
  const win = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3, navigator: options.navigator };
  function makeElement(id) {
    const el = {
      textContent: "", innerHTML: "", disabled: false,
      style: { setProperty(key,value){ this[key]=value; } },
      attrs: {}, children: {}, classes: new Set(),
      classList: { add(...keys){ keys.forEach(k=>el.classes.add(k)); }, remove(...keys){keys.forEach(k=>el.classes.delete(k));}, toggle(k,v){ if(v===undefined)v=!el.classes.has(k); v?el.classes.add(k):el.classes.delete(k);return v; }, contains(k){return el.classes.has(k);} },
      querySelector(key){return this.children[key]??null;},
      setAttribute(key,value){this.attrs[key]=value;},
      getAttribute(key){return this.attrs[key]??null;},
      addEventListener(type, callback) { listeners.set(id + ":" + type, callback); },
      getContext() { return ctx; },
      getBoundingClientRect() { return { left: 0, width: win.innerWidth }; },
      setPointerCapture(id) { captures.add(id); },
      hasPointerCapture(id) { return captures.has(id); },
      releasePointerCapture(id) { captures.delete(id); }
    };
    return el;
  }
  const els = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],makeElement(m[1])]));
  for(const m of html.matchAll(/<button id="(use[^"]+)".*?class="powerGlyph" aria-hidden="true">([^<]+)<\/span><span class="powerCount">([^<]+)<\/span><\/span><span class="powerLabel">([^<]+)/g)){
    for(const [key,value] of [[".powerGlyph",m[2]],[".powerCount",m[3]],[".powerLabel",m[4]]]){
      const child=makeElement(m[1]+key);child.textContent=value;els[m[1]].children[key]=child;
    }
  }
  win.addEventListener = (type, callback) => listeners.set("window:" + type, callback);
  const sandbox = vm.createContext({
    document: { getElementById: id => els[id]??null, hidden:false, addEventListener(type,callback){listeners.set("document:"+type,callback);} },
    URL,
    window: win,
    localStorage: { getItem: key => storage[key] ?? null, setItem: (key,value) => { if(blockedWrites===true||blockedWrites===key)throw Error("Simulated storage failure");storage[key] = value; } },
    requestAnimationFrame() {},
    performance: { now: () => 0 },
    console
  });
  vm.runInContext(script, sandbox);
  function run(code) { return vm.runInContext(code, sandbox); }
  function fire(id, type, fields = {}) {
    const cb = listeners.get(id + ":" + type);
    assert.equal(typeof cb, "function", id + ":" + type);
    cb({ preventDefault() {}, ...fields });
  }
  function setup(x = 0.5) {
    run("resetGame(); spawnTimer=sparkTimer=nextTrail=nextSingle=rareAt=1000; player.xRatio=player.targetXRatio=" + x);
  }
  function advance(seconds = 1) {
    run("for(let i=0;i<" + Math.round(seconds*60) + ";i++) update(1/60)");
  }
  function pointer(type,x,id=1,extra={}) {
    fire("game", type, { pointerId:id, isPrimary:true, pointerType:"touch", button:0, clientX:x, ...extra });
  }
  return { run, fire, setup, advance, pointer, win, gradients, gradientStops, arcs, paths, storage, els, failWrites(value){blockedWrites=value;} };
}

module.exports = { boot };
