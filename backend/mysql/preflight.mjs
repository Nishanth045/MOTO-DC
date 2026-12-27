import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'

const env=process.env
if(!env.MOTODC_MYSQL_URL){
  if(env.MOTODC_ENGINE==='mysql'||['once','verify'].includes(env.MOTODC_IMPORT)) throw Error('Missing MySQL URL')
  process.exit(0)
}
function prisma(...args) {
  const run=spawnSync(process.execPath,['node_modules/prisma/build/index.js',...args,'--schema','mysql/schema.prisma'],{encoding:'utf8',timeout:120000})
  if(run.status!==0) {
    console.error('MotoMySQL CLI failed',args[0],run.stderr?.match(/P[0-9]{4}/)?.[0]||'unknown')
    throw Error('CLI failed')
  }
}
async function test(db) {
  const key=randomUUID()
  const undo=new Error('Intentional rollback')
  await assert.rejects(db.$transaction(async t=>{
    const brand=await t.bikeBrand.create({data:{name:'Demo'+key,models:{create:{name:'Road'+key,variants:['ABS']}}}})
    const model=await t.bikeModel.findFirst({where:{brandId:brand.id,name:{contains:'road'+key}}})
    assert.deepEqual(model.variants,['ABS'])
    const u=await t.user.create({data:{email:key+'@example.invalid'}})
    const p=await t.product.create({data:{slug:key,name:'Test',brand:'Demo',price:100,stock:2}})
    const cart=await t.cart.create({data:{userId:u.id,items:{create:{productId:p.id,quantity:1}}},include:{items:true}})
    assert.equal(cart.items.length,1)
    const order=await t.order.create({data:{userId:u.id,number:key,total:100,subtotal:100,tax:0,shipping:0,items:{create:{productId:p.id,quantity:1,unitPrice:100}}},include:{items:true}})
    assert.equal(order.items[0].unitPrice,100)
    assert.equal((await t.product.update({where:{id:p.id},data:{stock:{decrement:1}}})).stock,1)
    const pic=await t.storeImage.create({data:{url:key,contentType:'application/octet-stream',data:Buffer.alloc(90000,1)}})
    assert.equal(pic.data.length,90000)
    throw undo
  },{timeout:40000}),err=>err===undo)
  assert.equal(await db.order.count({where:{number:key}}),0)
  assert.equal(await db.user.count({where:{email:key+'@example.invalid'}}),0)
  console.log('MotoMySQL PASS transaction, search, cart, order, inventory, image, rollback')
}
let phase='configuration',db
try {
  const target=new URL(env.MOTODC_MYSQL_URL)
  assert(target.protocol==='mysql:' && target.hostname.endsWith('.db.enzonic.com') && target.searchParams.get('sslaccept')==='strict')
  prisma('generate')
  const {default:mysql}=await import('../node_modules/.motodc-mysql/index.js')
  db=new mysql.PrismaClient({log:[]})
  phase='connect'
  await db.$connect()
  const [v]=await db.$queryRawUnsafe('SELECT VERSION() AS version')
  assert(v.version.startsWith('8.4.'))
  console.log('MotoMySQL connected 8.4')
  phase='schema'
  prisma('migrate','deploy')
  if(env.MOTODC_ENGINE==='mysql'){
    assert(!['once','verify'].includes(env.MOTODC_IMPORT))
    assert(await db.user.count()>0 && await db.bikeModel.count()>0)
    console.log('MotoMySQL store populated')
  } else {
    phase='transaction'
    await test(db)
    if(['once','verify'].includes(env.MOTODC_IMPORT)){
      phase='import'
      const {migrate}=await import('./import.mjs')
      await migrate(db,env.MOTODC_IMPORT==='verify')
    }
  }
} catch(e) {
  const hint=['certificate','TLS','timed out','access denied','authentication failed','reach database','handshake','closed the connection','not allowed'].find(s=>e.message?.toLowerCase().includes(s.toLowerCase()))
  console.error('MotoMySQL FAIL',phase,e.code||e.errorCode||'unknown',hint||'check settings')
  process.exitCode=1
} finally {await db?.$disconnect()}
