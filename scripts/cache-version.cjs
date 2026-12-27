// Run with --write whenever any packaged asset changes. CI rejects a stale version.
const fs=require("node:fs"), path=require("node:path"), crypto=require("node:crypto");
const root=path.resolve(__dirname,".."), sw=path.join(root,"sw.js");
const source=fs.readFileSync(sw,"utf8");
const core=JSON.parse(source.match(/const core=(\[[^\n]+\]);/)[1]);
const hash=crypto.createHash("sha256");
for(const name of core){hash.update(name+"\0");hash.update(fs.readFileSync(path.join(root,name)));hash.update("\0");}
const version="nova-streak-launch-"+hash.digest("hex").slice(0,16);
const next=source.replace(/const VERSION="[^"]+";/,'const VERSION="'+version+'";');
if(process.argv.includes("--write")){fs.writeFileSync(sw,next);console.log("Cache version:",version);}
else if(next!==source){console.error("Cache version out of date. Run node scripts/cache-version.cjs --write");process.exitCode=1;}
else console.log("Cache version verified:",version);
