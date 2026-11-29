// This file is loaded in both modes; standalone storage and controls stay local.
(() => {
 const care=window.facilityCare;if(!care)return;
 const banner=document.createElement('div');banner.id='sharedCareBanner';banner.className='card';banner.style.cssText='max-width:688px;margin:12px auto;border:2px solid #246a9a';
 document.querySelector('main').before(banner);
 const card=document.createElement('div');card.className='card';card.id='sharedCareReview';$('ref').prepend(card);
 let deferred=false,lastData='',scheduled=false;
 const disabled=new Map();
 function freeze(active){
  if(active){document.querySelectorAll('main input,main textarea,main select,main button,nav button,#facilitySignOut').forEach(el=>{if(!disabled.has(el))disabled.set(el,el.disabled);el.disabled=true;});}
  else{for(const [el,was] of disabled)if(el.isConnected)el.disabled=was;disabled.clear();}
 }
 function applyShared(force=false){
  if(!care.ready||care.busy)return;
  if(window.waterAppUpdates?.hasUnsaved()||(!force&&['maintenanceTracker','equipmentProfile'].includes(page))){deferred=true;return;}
  maintenanceRecords=JSON.parse(care.getItem('poolMaintenanceV547'));
  filterReadings=JSON.parse(care.getItem('poolFilterV547'));
  poolCleaningEquipment=JSON.parse(care.getItem('poolCleaningEquipmentV548'));
  equipmentProfiles=JSON.parse(care.getItem('poolEquipmentProfilesV552'));
  deferred=false;
  if(page==='maintenanceTracker')renderMaintenanceTracker();
  if(page==='equipmentProfile')renderEquipmentProfile();
  renderHomeMaintenanceSummary();
 }
 function refresh(){
  if(window.waterAppUpdates?.hasUnsaved()){notify('Save or finish your entries before refreshing shared records. Your form has been kept.');return;}
  applyShared(true);draw();
 }
 function exportBackup(){downloadJSON('original-browser-care-backup.json',{version:1,facility:$('facilityBannerName').textContent,maintenance:care.legacy.poolMaintenanceV547,pressure:care.legacy.poolFilterV547,equipment:care.legacy.poolCleaningEquipmentV548,profiles:care.legacy.poolEquipmentProfilesV552,unconfirmed:care.pending});}
 function draw(){
  const state=care.busy?'Saving or transferring maintenance records…':!navigator.onLine?'Maintenance is offline. New shared saves need a connection.':care.error||(Object.keys(care.pending).length?'A save needs confirmation. Use Retry Maintenance Connection; original records and retry details are retained.':!care.connected?'Maintenance connection pending.':care.conflicts.length?'Maintenance sharing connected — original browser records need review.':deferred?'New shared maintenance data is available. Finish your entries, then refresh.':'Maintenance and equipment records are shared and up to date.');
  banner.innerHTML='<p role="status">'+esc(state)+'</p>'+(deferred?'<button type="button" id="refreshSharedCare">Refresh Shared Records</button>':'')+(!care.connected||Object.keys(care.pending).length?'<button type="button" id="retrySharedCare">Retry Maintenance Connection</button>':'')+(care.conflicts.length?'<button type="button" id="reviewSharedCare">Review '+care.conflicts.length+' Browser Record(s)</button>':'');
  $('refreshSharedCare')?.addEventListener('click',refresh);
  $('retrySharedCare')?.addEventListener('click',()=>care.start());
  $('reviewSharedCare')?.addEventListener('click',()=>{show('ref');card.scrollIntoView({behavior:'smooth'});});
  card.innerHTML='<h3>Shared Maintenance & Equipment</h3><p>'+esc(state)+'</p><p>Original records from this signed-in facility account remain in this browser as a backup. Records from standalone mode or another facility account are not automatically transferred.</p><button type="button" id="exportOriginalCare" class="secondary">Back Up Original Browser Records</button><button type="button" id="exportCareDraft" class="secondary">Back Up Open Care Form</button>'+(care.conflicts.length?'<p>Review each original browser record against the shared version before choosing which equipment settings to use. History is never overwritten.</p>':'')+care.conflicts.map((c,index)=>{
   const shared=care.rows[c.key].find(r=>r.poolId===c.row.poolId&&(c.row.id?c.row.id===r.id:true));
   return '<details><summary>'+esc(c.row.pool||c.row.poolId)+' · '+esc(({poolMaintenanceV547:'Maintenance history',poolFilterV547:'Pressure history',poolCleaningEquipmentV548:'Installed equipment options',poolEquipmentProfilesV552:'Equipment profile'})[c.key])+'</summary><p>'+esc(c.message)+'</p><h4>Original browser record</h4><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(JSON.stringify(c.row,null,2))+'</pre><h4>Current shared record</h4><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(JSON.stringify(shared||null,null,2))+'</pre><button type="button" data-care-keep="'+index+'">Keep Shared Version; Retain Browser Backup</button>'+(['poolCleaningEquipmentV548','poolEquipmentProfilesV552'].includes(c.key)?'<button type="button" class="secondary" data-care-local="'+index+'">Use This Browser’s Equipment Settings</button>':'')+'</details>';
  }).join('');
  $('exportOriginalCare').onclick=exportBackup;
  $('exportCareDraft').onclick=()=>{const data={};document.querySelectorAll('#equipmentProfile input,#equipmentProfile select,#equipmentProfile textarea,#maintenanceTracker input,#maintenanceTracker select,#maintenanceTracker textarea').forEach(el=>{if(el.id&&el.type!=='file')data[el.id]=el.type==='checkbox'?el.checked:el.value;});downloadJSON('open-care-form-backup.json',{poolId:cur()?.id||'',fields:data});};
  const reviewed=care.conflicts.map(c=>JSON.parse(JSON.stringify(care.rows[c.key].find(r=>r.poolId===c.row.poolId&&(c.row.id?c.row.id===r.id:true))||null)));
  card.querySelectorAll('[data-care-keep],[data-care-local]').forEach(button=>button.onclick=async()=>{
   const useLocal=button.hasAttribute('data-care-local'),index=Number(useLocal?button.dataset.careLocal:button.dataset.careKeep);
   if(useLocal&&!confirm('Replace this pool’s shared equipment settings with the original browser version shown here? Other devices will receive the change.'))return;
   try{await care.resolve(index,useLocal,reviewed[index]);applyShared();}catch(error){notify(error.message);}draw();
  });
  freeze(care.busy);
 }
 function changed(){
  freeze(care.busy);
  if(scheduled)return;scheduled=true;
  setTimeout(()=>{scheduled=false;const data=JSON.stringify(care.rows);if(data!==lastData){lastData=data;deferred=true;}if(deferred&&!care.busy)applyShared();draw();},0);
 }
 window.addEventListener('care-sync-change',changed);
 window.addEventListener('online',draw);window.addEventListener('offline',draw);
 const previousShow=show;show=function(id){
  // Refresh the data used to build a newly opened form, but never replace a draft.
  if(!care.busy&&!window.waterAppUpdates?.hasUnsaved()&&care.ready){
   maintenanceRecords=JSON.parse(care.getItem('poolMaintenanceV547'));filterReadings=JSON.parse(care.getItem('poolFilterV547'));poolCleaningEquipment=JSON.parse(care.getItem('poolCleaningEquipmentV548'));equipmentProfiles=JSON.parse(care.getItem('poolEquipmentProfilesV552'));deferred=false;
  }
  previousShow(id);draw();
 };
 draw();
})();
