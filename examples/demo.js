import { format, remote, compare } from '../src/scan.js'

// In-memory example. Both snapshots use a simulated GitHub transport.
const sha='1'.repeat(40)
const snapshot = pkg => remote('demo/adapter','HEAD',async url=>{
  if (url.includes('/commits/')) return JSON.stringify({sha,commit:{tree:{sha}}})
  if (url.includes('/git/trees/')) return JSON.stringify({sha,tree:[{path:'package.json',mode:'100644'}]})
  return JSON.stringify(pkg,null,2)
})
const baseline = await snapshot({name:'adapter'})
console.log('01 / Before cloning (simulated)\n'+format(baseline))
const changed = await snapshot({name:'adapter',scripts:{postinstall:'node configure.js'}})
console.log('\n02 / Before installation (simulated)\n'+format(compare(changed,baseline)))
