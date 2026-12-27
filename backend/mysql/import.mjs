import { PrismaClient } from '@prisma/client'
import mysql from '../node_modules/.motodc-mysql/index.js'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'

// Parent tables precede children. Never merge into an occupied target.
const names = 'User UserIdentity RefreshToken OtpChallenge Address Wishlist Category Product WishlistItem BikeBrand BikeModel ProductFitment InventoryTransaction ProductImage ProductVariant Cart CartItem Order OrderItem Payment Review Coupon AdminAuditLog StoreSetting StoreImage'.split(' ')
const field = name => name[0].toLowerCase()+name.slice(1)
const models = mysql.Prisma.dmmf.datamodel.models
function sorted(name, rows) {
  const key = name==='StoreSetting'?'key':name==='StoreImage'?'url':'id'
  return rows.sort((a,b)=>a[key]<b[key]?-1:a[key]>b[key]?1:0)
}
function input(name,row) {
  const copy={...row}
  for(const f of models.find(m=>m.name===name).fields) {
    if(f.type==='Json' && copy[f.name]===null) copy[f.name]=f.isRequired?mysql.Prisma.JsonNull:mysql.Prisma.DbNull
  }
  return copy
}
export async function migrate(db,verifyOnly) {
  assert(process.env.MOTODC_PAUSE==='yes' && process.env.MOTODC_ENGINE!=='mysql')
  assert(new URL(process.env.DATABASE_URL).protocol.startsWith('postgres'))
  assert.equal(models.length,names.length)
  const pg=new PrismaClient({log:[]})
  let phase='snapshot'
  try {
    const data=await pg.$transaction(async p=>{
      const all={}
      for(const name of names) all[name]=sorted(name,await p[field(name)].findMany())
      return all
    },{isolationLevel:'RepeatableRead',timeout:90000})
    assert(data.User.length && data.BikeModel.length)
    await db.$transaction(async tx=>{
      for(const name of names) {
        phase=name
        const t=tx[field(name)], rows=data[name]
        if(!verifyOnly) {
          assert.equal(await t.count(),0)
          for(let i=0;i<rows.length;i+=50){
            const part=rows.slice(i,i+50).map(r=>input(name,r))
            assert.equal((await t.createMany({data:part})).count,part.length)
          }
        }
        if(!isDeepStrictEqual(sorted(name,await t.findMany()),rows)) throw Error('Mismatch')
      }
    },{timeout:150000})
    console.log('MotoMySQL verified all 25 tables',data.User.length,'users',data.BikeModel.length,'models')
  } catch(e) {
    console.error('MotoMySQL copy check failed',phase,e.code||'validation')
    throw Error('Import aborted')
  } finally { await pg.$disconnect() }
}
