// Every retry case of the model, run on QVAC's own downloadForOwnChecksum.
const [PKG,OUT]=Bare.argv.slice(2),P=PKG+'/test/dist/src/',N=PKG+'/node_modules/' // file URLs of packages/inference and of the model's answers
const fs=(await import(N+'bare-fs/index.js')).default
const {downloadForOwnChecksum}=await import(P+'handlers/load-model/resolve.js'),E=await import(P+'errors/index.js')
const answers=JSON.parse(fs.readFileSync(new URL(OUT)))
const OWN='aa'.repeat(32),OTHER='bb'.repeat(32);let ran=0,bad=0
for(const req of Object.keys(answers)){
  if(req[0]!=='r')continue
  const [joined,kind,hasOwn,same,seen]=[...req.slice(1)].map(Number)
  if(same&&!(hasOwn&&kind>=2))continue // the failure names no value, or the caller has none
  if(seen&&!(kind===2&&!same&&joined))continue // only another caller's value can have been seen
  const expected=same?OWN:OTHER
  const fail=()=>kind===0?new Error('network'):kind===1?new E.ChecksumUnavailableError('x'):new E.ChecksumValidationFailedError('x',{expected,actual:'cc',byRecord:kind===3})
  let calls=0,r
  try{await downloadForOwnChecksum(hasOwn?OWN:undefined,undefined,async(h)=>{calls++;if(calls<=(seen?2:1)){if(joined)h.onJoinedDownload();throw fail()}return 'file'});r='download again'}catch{r='stop: refused'}
  ran++;if(r!==answers[req]){bad++;console.log('DIFFERS',req,'model:',answers[req],'| code:',r)}
}
console.log(ran+' retry cases run on the real downloadForOwnChecksum; '+bad+' differ');Bare.exit(bad?1:0)
