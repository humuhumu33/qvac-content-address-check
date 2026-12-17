// A file with one flipped bit, through a record with the right SHA-256, given to the package's own loadModel and downloadAsset handlers.
// The registry client and the engine are stubs. Arguments: file URLs of the package's node_modules and of its built code.
const [N,D,must]=Bare.argv.slice(2);let accepted=0
const imp=async(p)=>(await import(N+p)).default
const fs=await imp('bare-fs/index.js'),os=await imp('bare-os/index.js'),path=await imp('bare-path/index.js'),crypto=await imp('bare-crypto/index.js')
const {z}=await import(N+'zod/index.js')
const {initEnv}=await import(D+'runtime/env.js')
const {handleDownloadAsset}=await import(D+'handlers/download-asset.js')
const {handleLoadModel}=await import(D+'handlers/load-model/handler.js')
const da=await import(D+'schemas/download-asset.js'), lm=await import(D+'schemas/load-model.js')
const {registerPlugin}=await import(D+'plugins/registry.js')
const {QVACRegistryClient:C}=await import(N+'@qvac/registry-client/index.js')
initEnv({homeDir:fs.mkdtempSync(path.join(os.tmpdir(),'qvac-check-'))})
const sha=(b)=>crypto.createHash('sha-256').update(b).digest('hex')
const good=Buffer.alloc(50000,7),flip=Buffer.from(good);flip[25000]^=1;const H=sha(good)
let loaded=null,n=0
const bind={sha256:H,byteLength:50000,coreKey:'00',blockOffset:0,blockLength:1,byteOffset:0}
C.prototype._open=async()=>{};C.prototype._close=async()=>{};C.prototype.ready=async()=>{};C.prototype.close=async()=>{}
C.prototype.downloadModel=async(p,s,o)=>{n++;fs.writeFileSync(o.outputFile,flip);return{model:{path:p,source:s,blobBinding:bind}}}
C.prototype.downloadBlob=async(b,o)=>{n++;fs.writeFileSync(o.outputFile,flip);return{artifact:{}}}
C.prototype.findModels=async()=>[1,2].map(i=>({path:`outside/s-0000${i}-of-00002.gguf`,source:'check',blobBinding:bind}))
registerPlugin({modelType:'flipped-file-check',displayName:'check',addonPackage:'check',loadConfigSchema:z.looseObject({}),handlers:{},
  createModel:(p)=>{loaded=sha(fs.readFileSync(p.modelPath));return{model:{load:async()=>{},unload:async()=>{}}}}})
const say=(call,row,r)=>{if(r.success)accepted++;console.log(call,'|',row,'|',r.success?'ACCEPTED':'REFUSED '+String(r.error).slice(0,110),'| downloads',n,'| engine got',loaded===null?'nothing':loaded===H?'right bytes':'WRONG BYTES')}
const rows=[['path',(p)=>p],['path+size+sha',(p)=>({src:p,expectedSize:50000,sha256Checksum:H})],['path+size',(p)=>({src:p,expectedSize:50000})]]
let i=0
for(const [row,mk] of rows){
  const src=()=>mk(`registry://check/outside/f${i++}.gguf`)
  n=0;loaded=null
  try{say('downloadAsset',row,await handleDownloadAsset(da.downloadAssetRequestSchema.parse(da.downloadAssetOptionsToRequestSchema.parse({assetSrc:src()}))))}catch(e){say('downloadAsset',row,{error:e.message})}
  n=0;loaded=null
  try{say('loadModel',row,await handleLoadModel(lm.loadModelRequestSchema.parse(lm.loadCustomPluginToRequestSchema.parse({modelSrc:src(),modelType:'flipped-file-check',modelFitPolicy:'off'}))))}catch(e){say('loadModel',row,{error:e.message})}
}
n=0;loaded=null
try{say('downloadAsset','path of a split model',await handleDownloadAsset(da.downloadAssetRequestSchema.parse(da.downloadAssetOptionsToRequestSchema.parse({assetSrc:'registry://check/outside/s-00001-of-00002.gguf'}))))}catch(e){say('downloadAsset','path of a split model',{error:e.message})}
Bare.exit(must==='refuse'&&accepted?1:0)
