// Keep the hash-based browser policy aligned with the single inline game script.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const file=path.resolve(__dirname,"../index.html"),source=fs.readFileSync(file,"utf8");
const scripts=[...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
const inline=scripts.filter(m=>!/^<script\s[^>]*\bsrc\s*=/i.test(m[0]));
if(inline.length!==1)throw Error("Expected exactly one inline script; review policy before changing script architecture.");
const hash=crypto.createHash("sha256").update(inline[0][1].replace(/\r\n?/g,"\n")).digest("base64");
const policy="default-src 'none'; script-src 'self' 'sha256-"+hash+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const meta='<meta http-equiv="Content-Security-Policy" content="'+policy+'">';
const old=/<meta http-equiv="Content-Security-Policy" content="[^"]*">/;
const next=old.test(source)?source.replace(old,meta):source.replace('<meta charset="UTF-8">','<meta charset="UTF-8">\n'+meta);
if(process.argv.includes("--write")){fs.writeFileSync(file,next);console.log("Content security policy updated.");}
else if(next!==source){console.error("Content security policy out of date. Run node scripts/content-security.cjs --write");process.exitCode=1;}
else console.log("Content security policy verified.");
