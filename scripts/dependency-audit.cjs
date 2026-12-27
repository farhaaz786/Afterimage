// Current browser build has no npm dependencies. If introduced, insist on a lockfile
// and audit the resolved graph without running package scripts.
const fs=require("node:fs"),{spawnSync}=require("node:child_process");
const root=require("node:path").resolve(__dirname,"..");
const packageFile=require("node:path").join(root,"package.json");
const lock=require("node:path").join(root,"package-lock.json");
if(!fs.existsSync(packageFile)&&!fs.existsSync(lock)){console.log("No root npm dependency manifest; dependency audit not applicable.");}
else if(!fs.existsSync(packageFile)||!fs.existsSync(lock)){console.error("Dependency manifest and npm lockfile must both be committed.");process.exitCode=1;}
else{
 const result=spawnSync("npm",["audit","--audit-level=high","--ignore-scripts"],{cwd:root,stdio:"inherit"});
 process.exitCode=result.status??1;
}
