// Every order of 2 to 4 callers sharing one download, run on QVAC's own resolver. Only the registry client is a stub.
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
// Every order of 2 to 4 callers sharing one path, against every kind of record; each must get the answer the model gives it.
const NAME={ChecksumValidationFailedError:'refuse: hash does not match',ChecksumUnavailableError:'refuse: nothing to check against'}
let ran=0,bad=0,most=0,n=0
const orders=(k)=>k?orders(k-1).flatMap((o)=>['none','right','wrong1','wrong2'].map((c)=>[...o,c])):[[]]
for(const k of [2,3,4])for(const order of orders(k))for(const rec of ['right','wrong','none']){
  const bytes=Buffer.from(crypto.randomBytes(5000)),H=sha(bytes),src='registry://replay/callers/'+(n++)+'.gguf'
  now.bytes=bytes;now.record=rec==='none'?undefined:{sha256:rec==='right'?H:'ab'.repeat(32),byteLength:5000}
  const before=now.downloads,hash={right:H,wrong1:'cd'.repeat(32),wrong2:'ef'.repeat(32)}
  const got=await Promise.all(order.map((c)=>resolveModelPath(c==='none'?src:{src,sha256Checksum:hash[c]}).then((p)=>sha(fs.readFileSync(p))===H?'accept':'accepted other bytes',(e)=>NAME[e.constructor.name]??'other: '+e.message)))
  const ask=(c,starter)=>answers['1'+'0'+(c==='none'?0:1)+'0'+(c==='right'?1:0)+(rec==='none'?0:1)+(rec==='right'?1:0)+'0'+starter]
  const wrong=order.flatMap((c,i)=>{const may=[ask(c,0)];if(order.includes('right'))may.push(ask(c,1));return may.includes(got[i])?[]:[c+': model '+may.join(' or ')+', loader '+got[i]]})
  const used=now.downloads-before;most=Math.max(most,used);ran++
  if(wrong.length||used>k){bad++;if(bad<=10)console.log('DIFFERS',order.join(','),'record',rec,'downloads',used,wrong.join(' | '))}
}
console.log(ran+' groups of callers run on the real loader; '+bad+' differ; at most '+most+' downloads for 4 callers');Bare.exit(bad?1:0)
