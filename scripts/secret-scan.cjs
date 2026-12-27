// Security checks for every reachable Git object. No matched value is printed.
const {execFileSync}=require("node:child_process");
const {TextDecoder}=require("node:util");
const detectors=[
 ["private key",/-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
 ["GitHub token",/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{60,})\b/],
 ["AWS access key",/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
 ["Stripe secret",/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/],
 ["Slack token",/\bxox[baprs]-[A-Za-z0-9-]{15,}\b/],
 ["Google API key",/\bAIza[0-9A-Za-z_-]{35}\b/],
 ["OpenAI API key",/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}\b/],
 ["GitLab token",/\bglpat-[A-Za-z0-9_-]{20,}\b/],
 ["credential assignment",/\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|password|secret[_-]?key)\s*[:=]\s*["'][A-Za-z0-9_\/+.-]{12,}["']/i],
 ["credential URL",/https?:\/\/[^:\s/@]+:[^@\s/]{8,}@[^/\s]+/i]
];
function scanText(text){return detectors.filter(([,pattern])=>pattern.test(text)).map(([name])=>name);}
function git(args,options={}){return execFileSync("git",args,{maxBuffer:256*1024*1024,...options});}
function scanHistory(){
 if(git(["rev-parse","--is-shallow-repository"]).toString().trim()!=="false")throw Error("Full history required (fetch-depth: 0)");
 const ids=[...new Set(git(["rev-list","--objects","--all","HEAD"]).toString().trim().split("\n").map(line=>line.split(" ")[0]))];
 const input=ids.join("\n")+"\n";
 const objects=git(["cat-file","--batch-check=%(objectname) %(objecttype)"],{input}).toString().trim().split("\n");
 if(objects.some(line=>!/^([0-9a-f]{40,64}) (blob|commit|tree|tag)$/.test(line)))throw Error("Incomplete Git object listing");
 const selected=objects.filter(line=>/ (blob|commit|tag)$/.test(line)).map(line=>line.split(" ")[0]);
 const bytes=git(["cat-file","--batch"],{input:selected.join("\n")+"\n"});
 let pos=0,textCount=0,binaryCount=0,hits=0;
 for(const expected of selected){
  const end=bytes.indexOf(10,pos);if(end<0)throw Error("Truncated Git object header");
  const [sha,type,sizeRaw]=bytes.subarray(pos,end).toString().split(" "),size=Number(sizeRaw);
  if(sha!==expected||!Number.isSafeInteger(size)||size<0||end+1+size>=bytes.length)throw Error("Incomplete Git object");
  const body=bytes.subarray(end+1,end+1+size);pos=end+size+2;
  let text;
  try{if(body.includes(0))throw Error();text=new TextDecoder("utf-8",{fatal:true}).decode(body);}catch{binaryCount++;continue;}
  textCount++;
  for(const type of scanText(text)){hits++;console.error("Potential credential:",type,"object",sha);}
 }
 console.log("Secret scan:",textCount,"text objects;",binaryCount,"binary objects excluded;",hits,"potential matches.");
 return hits;
}
if(require.main===module){try{if(scanHistory())process.exitCode=1;}catch(error){console.error("Secret scan could not complete:",error.message);process.exitCode=2;}}
module.exports={scanText,scanHistory};
