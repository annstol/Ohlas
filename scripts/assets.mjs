import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {dirname} from 'node:path'
const hashes=JSON.parse(await readFile('scripts/assets.json','utf8'))
const digest=buf=>createHash('sha256').update(buf).digest('hex')
for(const [path,sum] of Object.entries(hashes)){
 if(!/^web\/[\w./-]+$/.test(path)||path.includes('..'))throw Error(path)
 const prior=await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e})
 if(prior&&digest(prior)===sum)continue
 if(prior)throw Error('Místní soubor se liší: '+path)
 const res=await fetch('https://film-mate.classicpaper16.chatgpt.site/'+path.slice(4))
 const buf=Buffer.from(await res.arrayBuffer())
 if(!res.ok||digest(buf)!==sum)throw Error('Obsah nelze ověřit: '+path)
 await mkdir(dirname(path),{recursive:true})
 await writeFile(path,buf,{flag:'wx'})
}
console.log('Ověřeno souborů:',Object.keys(hashes).length)
