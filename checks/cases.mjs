// Every download and cache case of the model, run on QVAC's own resolver. Only the registry client is a stub.
const [PKG,OUT]=Bare.argv.slice(2),P=PKG+'/test/dist/src/',N=PKG+'/node_modules/' // file URLs of packages/inference and of the model's answers
const load=async(p)=>{const m=await import(N+p);return m.default??m}
const fs=await load('bare-fs/index.js'),os=await load('bare-os/index.js'),path=await load('bare-path/index.js'),crypto=await load('bare-crypto/index.js')
const {initEnv}=await import(P+'runtime/env.js'),{resolveModelPath}=await import(P+'handlers/load-model/resolve.js')
const {QVACRegistryClient}=await import(N+'@qvac/registry-client/index.js')
const answers=JSON.parse(fs.readFileSync(new URL(OUT)))
const sha=(b)=>crypto.createHash('sha-256').update(b).digest('hex'),sleep=(n)=>new Promise((r)=>setTimeout(r,n))
const home=fs.mkdtempSync(path.join(os.tmpdir(),'qvac-replay-'));initEnv({homeDir:home})
const now={bytes:null,record:undefined,holds:[],downloads:0};const X=QVACRegistryClient.prototype;X.ready=async()=>{};X.close=async()=>{}
const deliver=async(o)=>{now.downloads++;await sleep(25);fs.writeFileSync(o.outputFile,now.bytes)}
X.findBy=async()=>now.holds;X.downloadBlob=async(b,o)=>deliver(o)
X.downloadModel=async(p,s,o)=>{await deliver(o);return {model:{blobBinding:now.record}}}
const go=(src,fb)=>resolveModelPath(src,undefined,undefined,undefined,undefined,fb).then((p)=>({p}),(e)=>({e}))
const word=(r)=>r.p?'accept':({ChecksumConflictError:'refuse: two different hashes',ChecksumValidationFailedError:'refuse: hash does not match',ChecksumUnavailableError:'refuse: nothing to check against'})[r.e.constructor.name]??(/fallbackSrc is only supported/.test(r.e.message)?'refuse: nothing to check against':'other: '+r.e.constructor.name+' '+r.e.message)
let n=0,ran=0,bad=0;const skipped={}
const skip=(why)=>{skipped[why]=(skipped[why]??0)+1}
for(const req of Object.keys(answers)){
  if(req[0]==='r')continue
  const [route,A,C,same,own,rec,recOk,size,starter]=[...req].map(Number)
  // A flag that has no meaning in a case must be 0, so each situation runs once.
  if((same&&!(A&&C))||(own&&!(A||C))||(recOk&&!rec)||(starter&&route!==1)||(route>=2&&rec)){skip('same situation as another case');continue}
  if(A&&route<2&&!(A&&C&&!same)&&(!rec||recOk!==own)){skip('cannot happen: an address finds only the record with that hash');continue}
  if(A&&route===1&&!(C&&!same)&&starter!==own){skip('cannot happen: callers of one address share its hash');continue}
  if(route===2&&C&&!A&&!size){skip('not a cached load: without a size the loader downloads, which is route 0');continue}
  const right=Buffer.from(crypto.randomBytes(5000)),flip=Buffer.from(right);flip[99]^=1
  const bytes=(A||C)?(own?right:flip):right,H=sha(right),id='replay/'+(n++)+'.gguf'
  const src='registry://replay/'+(A?'sha256/'+H:id)
  const arg={src};if(C)arg.sha256Checksum=(A&&!same)?'0'.repeat(64):H;if(size)arg.expectedSize=5000
  const record=(b,h,ok)=>h?{sha256:ok?sha(b):'ab'.repeat(32),byteLength:5000}:undefined
  now.holds=route===3?[]:[{path:'x/y.gguf',source:'replay',blobBinding:{sha256:H,byteLength:5000}}]
  let fb,before,r
  if(route===2){now.bytes=right;now.record=record(right,1,1);const p=(await go({src,expectedSize:5000})).p;fs.writeFileSync(p,bytes);const t=new Date(Date.now()-3.6e6-n*1000);fs.utimesSync(p,t,t)
    now.bytes=right}
  else{now.bytes=bytes;now.record=record(bytes,rec,recOk)}
  if(route===3){fb=path.join(home,'other-'+n+'.gguf');fs.writeFileSync(fb,bytes)}
  before=now.downloads
  if(route===1){const s=A?src:{src,sha256Checksum:starter?sha(bytes):'cd'.repeat(32)};const first=go(s);r=await go(arg).then(async(x)=>(await first,x))}
  else r=await go(arg,fb)
  let got=word(r);if(route===2&&now.downloads>before)got=r.p&&sha(fs.readFileSync(r.p))===H?'download it':'downloaded, then '+got
  if(route===1&&r.p&&(A||C)&&sha(fs.readFileSync(r.p))!==H)got='accepted other bytes'
  ran++;if(got!==answers[req]){bad++;console.log('DIFFERS',req,'model:',answers[req],'| loader:',got)}
}
console.log(ran+' download and cache cases run on the real loader; '+bad+' differ');Bare.exit(bad?1:0)
