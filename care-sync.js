// Facility-scoped care records. Transactions run only through the injected transport.
export const CARE_KEYS={poolMaintenanceV547:'maintenance',poolFilterV547:'pressure',poolCleaningEquipmentV548:'checklist',poolEquipmentProfilesV552:'equipment'};
const HISTORY=new Set(['maintenance','pressure']);
export function canonical(value){
 if(value===undefined)return 'null';
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
}
const clone=value=>JSON.parse(JSON.stringify(value));
export function validateCare(kind,row){
 if(!row||typeof row.poolId!=='string'||!row.poolId||row.poolId.length>200)throw Error('A care record has an invalid pool ID.');
 if(HISTORY.has(kind)){
  if(typeof row.id!=='string'||!row.id||row.id.length>200||typeof row.pool!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||!Number.isFinite(Date.parse(row.recorded)))throw Error('A care history record is invalid.');
  if(kind==='maintenance'&&(!['task','label','initials','note'].every(k=>typeof row[k]==='string')||(row.beltResult!==undefined&&!['both','one','unclear'].includes(row.beltResult))))throw Error('A maintenance record is invalid.');
  if(kind==='pressure'&&(![row.baseline,row.current,row.threshold].every(Number.isFinite)||row.baseline<0||row.current<0||row.baseline>100||row.current>100||row.threshold<1||row.threshold>50||(row.originalPressure!=null&&(!Number.isFinite(row.originalPressure)||row.originalPressure<0||row.originalPressure>100))||(row.cartridgeEvent!==undefined&&!['reading','cleaned','replaced'].includes(row.cartridgeEvent))))throw Error('A pressure record is invalid.');
 }else if(kind==='checklist'){
  if(row.weeklyDay!==undefined&&(!Number.isInteger(row.weeklyDay)||row.weeklyDay<0||row.weeklyDay>6))throw Error('Invalid weekly maintenance day.');
  if(row.residential!==undefined&&typeof row.residential!=='boolean')throw Error('Invalid maintenance profile.');
  if(typeof row.door!=='boolean'||typeof row.trainer!=='boolean'||(row.beltTracking!==undefined&&typeof row.beltTracking!=='boolean'))throw Error('Equipment checklist settings are invalid.');
 }else if(kind==='equipment'){
  if(!row.equipment||typeof row.equipment!=='object'||Array.isArray(row.equipment)||!row.links||typeof row.links!=='object'||Array.isArray(row.links)||!Array.isArray(row.tasks))throw Error('An equipment profile is invalid.');
  const types=['pump','filter','heater','chiller','sanitizer'];
  const text=(v,max)=>typeof v==='string'&&v.length<=max;
  for(const type of Object.keys(row.equipment)){
   const e=row.equipment[type];
   if(!types.includes(type)||!e||!['unknown','installed','absent'].includes(e.status)||!['brand','model','serial','notes'].every(k=>text(e[k],k==='notes'?1000:120)))throw Error('Invalid shared equipment details.');
  }
  for(const [id,type] of Object.entries(row.links))if(!/^[a-zA-Z0-9-]{1,100}$/.test(id)||!(type===''||types.includes(type)))throw Error('Invalid shared equipment task link.');
  const ids=new Set();
  for(const t of row.tasks){if(!/^eq-[a-zA-Z0-9-]{1,80}$/.test(t.id)||ids.has(t.id)||!text(t.name,160)||!t.name.trim()||!text(t.description,1000)||!types.includes(t.equipmentType)||!Number.isInteger(t.days)||t.days<1||t.days>3650)throw Error('Invalid shared maintenance task.');ids.add(t.id);}
 }else throw Error('Unknown care record type.');
 if(canonical(row).length>240000)throw Error('This care record is too large to share. Its browser copy has been kept.');
 return row;
}
async function hash(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
export async function careIdentity(kind,row){return kind+'-'+await hash(row.poolId+'\0'+(HISTORY.has(kind)?row.id:''));}
export function mergeCare(kind,existing,desired,base){
 validateCare(kind,desired);
 const current=existing?JSON.parse(existing.payload):null;
 if(existing&&(existing.kind!==kind||existing.poolId!==desired.poolId))throw Error('Shared record identity does not match.');
 if(canonical(current)===canonical(desired))return null; // Already committed, including ambiguous retries.
 if(HISTORY.has(kind)&&existing)throw Error('A shared record with this ID has different details. Both copies have been kept; review the original browser backup.');
 if(!HISTORY.has(kind)&&canonical(current)!==canonical(base||null))throw Error('Another device changed this equipment profile or checklist. Your entries are still open. Back up your draft, discard the unsaved form, refresh shared records, then reapply the change.');
 return {kind,poolId:desired.poolId,payload:JSON.stringify(desired),revision:(existing?.revision||0)+1};
}
export class CareSync {
 constructor({storage,prefix,transport,online=()=>true,onChange=()=>{}}){
  this.storage=storage;this.prefix=prefix;this.transport=transport;this.online=online;this.onChange=onChange;
  this.rows=Object.fromEntries(Object.keys(CARE_KEYS).map(key=>[key,[]]));
  this.ready=false;this.connected=false;this.busy=false;this.error='Connecting maintenance records…';this.conflicts=[];this.stopped=false;
  this.legacy={};
  for(const key of Object.keys(CARE_KEYS)){const raw=storage.getItem(prefix+key);const rows=JSON.parse(raw||'[]');if(!Array.isArray(rows))throw Error('Original browser care records could not be read. They have not been changed.');this.legacy[key]=rows;this.rows[key]=clone(rows);}
  this.ledgerKey=prefix+'careMigrationV5614';
  this.ledger=JSON.parse(storage.getItem(this.ledgerKey)||'{}');
  this.retryKey=prefix+'careRetryV5614';this.pending=JSON.parse(storage.getItem(this.retryKey)||'{}');this.recovered={};
 }
 emit(){this.onChange(this);}
 getItem(key){return JSON.stringify(this.rows[key]);}
 async start(){
  if(this.starting)return this.starting;
  if(this.busy)return;
  this.starting=this.connect();
  try{return await this.starting;}finally{this.starting=null;}
 }
 async connect(){
  if(this.stopped)return;
  this.unsubscribe?.();this.unsubscribe=null;this.connected=false;
  try{
   const docs=await this.transport.readAll();if(this.stopped)return;
   this.accept(docs,true);this.busy=true;this.emit();
   await this.migrate();
   await this.recoverPending();
   if(this.stopped)return;
   this.accept(await this.transport.readAll(),true);
   this.unsubscribe=this.transport.watch((docs,confirmed)=>{if(!this.stopped)this.accept(docs,confirmed);},error=>{if(!this.stopped){this.connected=false;this.error='Maintenance sharing unavailable: '+friendlyError(error);this.emit();}});
   this.error='';
  }catch(error){this.connected=false;this.error='Maintenance sharing unavailable: '+friendlyError(error);}
  finally{this.busy=false;this.emit();}
 }
 accept(docs,confirmed){
  if(!confirmed){this.connected=false;this.error='Maintenance connection is pending; showing the last confirmed records.';this.emit();return;}
  const next=Object.fromEntries(Object.keys(CARE_KEYS).map(key=>[key,[]]));
  for(const doc of docs){const key=Object.keys(CARE_KEYS).find(k=>CARE_KEYS[k]===doc.kind);if(!key)throw Error('Unexpected shared care record.');const row=validateCare(doc.kind,JSON.parse(doc.payload));if(row.poolId!==doc.poolId)throw Error('Shared care pool ID mismatch.');next[key].push(row);}
  for(const rows of Object.values(next))rows.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.recorded||'').localeCompare(String(b.recorded||''))||String(a.poolId).localeCompare(String(b.poolId)));
  this.rows=next;this.ready=true;this.connected=true;this.error='';this.emit();
 }
 async migrate(){
  this.conflicts=[];
  for(const [key,rows] of Object.entries(this.legacy))for(const row of rows){
   if(this.stopped)throw Error('Session changed.');
   const fingerprint=await hash(key+'\0'+canonical(row));if(this.ledger[fingerprint])continue;
   try{
    const kind=CARE_KEYS[key];validateCare(kind,row);const id=await careIdentity(kind,row);
    await this.transport.commit(HISTORY.has(kind)?'careRecords':'careSettings',id,existing=>mergeCare(kind,existing,row,null));
    this.markMigrated(fingerprint);
   }catch(error){if(['permission-denied','unavailable','unauthenticated'].includes(error?.code))throw error;this.conflicts.push({key,row:clone(row),fingerprint,message:friendlyError(error)});}
  }
 }
 markMigrated(fingerprint){const next={...this.ledger,[fingerprint]:true};this.storage.setItem(this.ledgerKey,JSON.stringify(next));this.ledger=next;}
 async recoverPending(){
  for(const [fingerprint,entry] of Object.entries(this.pending)){
   const kind=CARE_KEYS[entry.key];if(!HISTORY.has(kind))throw Error('Invalid saved retry record.');
   validateCare(kind,entry.row);const id=await careIdentity(kind,entry.row);
   await this.transport.commit('careRecords',id,existing=>mergeCare(kind,existing,entry.row,null));
   this.recovered[fingerprint]=clone(entry.row);
   this.removePending(fingerprint);
  }
 }
 removePending(fingerprint){const next={...this.pending};delete next[fingerprint];this.storage.setItem(this.retryKey,JSON.stringify(next));this.pending=next;}
 async save(key,next,previous){
  if(this.stopped||!this.ready||!this.connected||!this.online())throw Error('Maintenance sharing is offline or not ready. Keep this form open and try again when connected.');
  if(this.busy)throw Error('A maintenance save or migration is already in progress. Please wait and try again.');
  const kind=CARE_KEYS[key];if(!kind||!Array.isArray(next)||!Array.isArray(previous))throw Error('Invalid care save.');
  this.busy=true;this.emit();
  try{
   const identity=row=>HISTORY.has(kind)?row.poolId+'\0'+row.id:row.poolId;
   const old=new Map(previous.map(row=>[identity(row),row]));
   const completed=[];
   for(let row of next){
    const base=old.get(identity(row));if(canonical(base)===canonical(row))continue;
    validateCare(kind,row);
    if(HISTORY.has(kind)){
     const {id:unusedId,recorded:unusedTime,...contents}=row;
     const fingerprint=await hash(key+'\0'+canonical(contents));
     if(this.pending[fingerprint])row=clone(this.pending[fingerprint].row);
     else if(this.recovered[fingerprint])row=clone(this.recovered[fingerprint]);
     else{const pending={...this.pending,[fingerprint]:{key,row:clone(row)}};this.storage.setItem(this.retryKey,JSON.stringify(pending));this.pending=pending;}
     completed.push(fingerprint);
    }
    const id=await careIdentity(kind,row);
    await this.transport.commit(HISTORY.has(kind)?'careRecords':'careSettings',id,existing=>mergeCare(kind,existing,row,base));
   }
   this.accept(await this.transport.readAll(),true);
   for(const fingerprint of completed){this.removePending(fingerprint);delete this.recovered[fingerprint];}
  }finally{this.busy=false;this.emit();}
 }
 async resolve(index,useLocal,reviewedShared){
  if(!this.connected||!this.online()||this.busy)throw Error('Reconnect and wait for the current save before reviewing migration.');
  const conflict=this.conflicts[index];if(!conflict)return;
  this.busy=true;this.emit();
  try{
   if(useLocal){
    const kind=CARE_KEYS[conflict.key];if(HISTORY.has(kind))throw Error('History collisions cannot overwrite shared records. Export the original browser backup for review.');
    validateCare(kind,conflict.row);const id=await careIdentity(kind,conflict.row);
    // Explicitly chosen replacement is conditional on the version shown to the user.
    if(reviewedShared===undefined)throw Error('Refresh the migration review before choosing a version.');
    const shown=reviewedShared;
    await this.transport.commit('careSettings',id,existing=>mergeCare(kind,existing,conflict.row,shown));
   }
   this.markMigrated(conflict.fingerprint);this.conflicts.splice(index,1);
   this.accept(await this.transport.readAll(),true);
  }finally{this.busy=false;this.emit();}
 }
 stop(){this.stopped=true;this.connected=false;this.unsubscribe?.();}
}
export function friendlyError(error){
 if(error?.code==='permission-denied')return 'Firebase access rules must be enabled for shared maintenance. Original browser records are unchanged.';
 if(error?.code==='unavailable')return 'Could not reach Firebase. Try again when connected.';
 return error?.message||'The save could not be confirmed. Retry the same entry; existing records will not be overwritten.';
}
export function firestoreCareTransport({db,sdk,facility,sessionValid}){
 const collections=['careRecords','careSettings'].map(name=>sdk.collection(facility,name));
 const check=()=>{if(!sessionValid())throw Error('Facility session changed. Sign in again.');};
 return {
  async readAll(){check();const snaps=await Promise.all(collections.map(c=>sdk.getDocsFromServer(c)));check();return snaps.flatMap(s=>s.docs.map(d=>d.data()));},
  async commit(collection,id,calculate){
   check();const ref=sdk.doc(sdk.collection(facility,collection),id);
   return sdk.runTransaction(db,async tx=>{check();const snap=await tx.get(ref);const next=calculate(snap.exists()?snap.data():null);if(next)tx.set(ref,{...next,updatedAt:sdk.serverTimestamp()});});
  },
  watch(onData,onError){
   const snapshots=[null,null];
   const stops=collections.map((c,index)=>sdk.onSnapshot(c,{includeMetadataChanges:true},snapshot=>{
    if(!sessionValid())return;
    snapshots[index]=snapshot;
    if(snapshots.some(s=>!s))return;
    const confirmed=snapshots.every(s=>!s.metadata.fromCache&&!s.metadata.hasPendingWrites);
    try{onData(snapshots.flatMap(s=>s.docs.map(d=>d.data())),confirmed);}catch(error){onError(error);}
   },onError));
   return ()=>stops.forEach(stop=>stop());
  }
 };
}
