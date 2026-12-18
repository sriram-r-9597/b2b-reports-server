import fs from 'node:fs'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import {parse} from 'csv-parse/sync'
import {connectDatabase} from './src/config/database.js'
import {projectFields} from './src/config/project-template.js'
import {validateProject,listProjectReports} from './src/controllers/project-report-controller.js'
import {ProjectReport} from './src/models/project-report.js'
const [header,...rows]=parse(fs.readFileSync(process.argv[2]),{bom:true,trim:true,skip_empty_lines:true})
assert.deepEqual(header,projectFields.map(f=>f.key==='status'?'Status':f.label))
assert.equal(rows.length,58)
const projects=rows.map((row,i)=>{
 const {project,error}=validateProject(Object.fromEntries(projectFields.map(({key},j)=>[key,row[j]])))
 if(error) throw Error('Record '+(i+1)+' '+error)
 return project
})
await Promise.all(projects.map(p=>new ProjectReport(p).validate()))
console.log('Validated',projects.length)
if(process.argv[3]==='--replace'){
 try{
 await connectDatabase(process.env.MONGODB_URI)
 assert.equal(mongoose.connection.name,'zendelivery')
 fs.mkdirSync('backups',{recursive:true})
 const path='backups/reports-'+Date.now()+'.json'
 const json=mongoose.mongo.BSON.EJSON
 await mongoose.connection.transaction(async session=>{
 const old=await ProjectReport.collection.find({},{session}).toArray()
 assert.equal(old.length,58)
 fs.writeFileSync(path,json.stringify(old,{relaxed:false}),{flag:'wx',flush:true})
 assert.equal(json.parse(fs.readFileSync(path,'utf8')).length,58)
 await ProjectReport.deleteMany({}, {session})
 await ProjectReport.insertMany([...projects].reverse(),{session})
 },{maxCommitTimeMS:10000})
 console.log('Backup',path)
 await listProjectReports(null,{json(data){
 assert.equal(data.length,58)
 const canonical=arr=>arr.map(p=>JSON.stringify(projectFields.map(f=>p[f.key]??''))).sort()
 assert.deepEqual(canonical(data),canonical(projects))
 console.log('Verified',data.length,data.filter(p=>p.status==='Completed').length,data.filter(p=>p.deliveryOutcome==='Positive').length,data.filter(p=>p.deliveryOutcome==='Negative').length)
 }})
 }finally{await mongoose.disconnect()}
}
