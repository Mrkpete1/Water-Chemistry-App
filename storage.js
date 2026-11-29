const appStorage = window.facilityStorage;
function readStore(key){try{const value=JSON.parse(appStorage.getItem(key)||'[]');return Array.isArray(value)?value:[]}catch(e){alert('Unable to read '+key+'. Original stored data has not been overwritten. Export or recover your browser data before continuing.');throw e}}
function persist(key,value){try{appStorage.setItem(key,JSON.stringify(value))}catch(e){alert('Storage failed. This change was not saved. Export your records and check browser storage.');throw e}}

// Maintenance saves are confirmed by the server in shared mode, local in standalone mode.
function careStorageDescription(){return window.facilityCare?'Maintenance, pressure and equipment records are shared with this facility after a confirmed save.':'Maintenance, pressure and equipment records are saved in this browser only.'}
async function persistCare(key,next,previous){
 try{
  if(window.facilityCare){await window.facilityCare.save(key,next,previous);next.splice(0,next.length,...JSON.parse(window.facilityCare.getItem(key)));}
  else persist(key,next);
  return true;
 }catch(error){notify(error.message||'The shared save could not be confirmed. Keep your entries and try again.');return false;}
}
