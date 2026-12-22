import { useAuthStore } from '../store/auth.store';
import { CRUD_MODULES } from './crudSchemas';

export interface ApiEnvelope<T> { success: boolean; data: T; error: string | null; }

const isPagesDemo = () => typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
const demoPatients = [
  { id:'p-1001', patientCode:'DEMO-1001', firstName:'Ayesha',lastName:'Rahman',phone:'+8801700001001',email:'ayesha.demo@example.test',gender:'FEMALE',bloodGroup:'A+',dateOfBirth:'1988-04-12',city:'Dhaka',address:'Dhanmondi, Dhaka' },
  { id:'p-1002', patientCode:'DEMO-1002', firstName:'Tanvir',lastName:'Hasan',phone:'+8801700001002',email:'tanvir.demo@example.test',gender:'MALE',bloodGroup:'O+',dateOfBirth:'1979-09-03',city:'Dhaka',address:'Mirpur, Dhaka' },
  { id:'p-1003', patientCode:'DEMO-1003', firstName:'Nusrat',lastName:'Jahan',phone:'+8801700001003',email:'nusrat.demo@example.test',gender:'FEMALE',bloodGroup:'B+',dateOfBirth:'1995-01-22',city:'Gazipur',address:'Gazipur' },
  { id:'p-1004', patientCode:'DEMO-1004', firstName:'Imran',lastName:'Khan',phone:'+8801700001004',email:'imran.demo@example.test',gender:'MALE',bloodGroup:'AB+',dateOfBirth:'1968-07-17',city:'Narayanganj',address:'Narayanganj' },
  { id:'p-1005', patientCode:'DEMO-1005', firstName:'Farhana',lastName:'Akter',phone:'+8801700001005',email:'farhana.demo@example.test',gender:'FEMALE',bloodGroup:'O-',dateOfBirth:'2001-11-29',city:'Dhaka',address:'Uttara, Dhaka' },
];
const demoDepartments = ['Cardiology','Emergency','Internal Medicine','Pediatrics','Radiology','Laboratory'].map((name,i)=>({id:'dep-'+(i+1),name,code:'D-'+String(i+1).padStart(2,'0'),description:name+' department',status:'ACTIVE'}));
const demoEmployees = [
  {id:'e-101',employeeCode:'EMP-0101',firstName:'Dr. Samiul',lastName:'Islam',email:'samiul.demo@example.test',phone:'+8801800000101',designation:'Consultant Doctor',specialization:'Cardiology',departmentId:'dep-1',department:{name:'Cardiology'},status:'ACTIVE',baseSalary:125000},
  {id:'e-102',employeeCode:'EMP-0102',firstName:'Dr. Mitu',lastName:'Chowdhury',email:'mitu.demo@example.test',phone:'+8801800000102',designation:'Senior Physician',specialization:'Internal Medicine',departmentId:'dep-3',department:{name:'Internal Medicine'},status:'ACTIVE',baseSalary:118000},
  {id:'e-103',employeeCode:'EMP-0103',firstName:'Dr. Arif',lastName:'Hossain',email:'arif.demo@example.test',phone:'+8801800000103',designation:'Pediatrician',specialization:'Pediatrics',departmentId:'dep-4',department:{name:'Pediatrics'},status:'ACTIVE',baseSalary:110000},
  {id:'e-104',employeeCode:'EMP-0104',firstName:'Nabila',lastName:'Sultana',email:'nabila.demo@example.test',phone:'+8801800000104',designation:'Head Nurse',specialization:'Nursing',departmentId:'dep-2',department:{name:'Emergency'},status:'ACTIVE',baseSalary:65000},
  {id:'e-105',employeeCode:'EMP-0105',firstName:'Rafiq',lastName:'Ahmed',email:'rafiq.demo@example.test',phone:'+8801800000105',designation:'Lab Technologist',specialization:'Pathology',departmentId:'dep-6',department:{name:'Laboratory'},status:'ACTIVE',baseSalary:52000},
];
const demoWards = [
 {id:'w-1',name:'General Ward A',wardType:'GENERAL',floor:'2',dailyRate:2500,beds:Array.from({length:10},(_,i)=>({id:'b-a'+i,bedNumber:'A-'+String(i+1).padStart(2,'0'),status:i<7?'OCCUPIED':i===7?'CLEANING':'AVAILABLE'}))},
 {id:'w-2',name:'Cardiac Care Unit',wardType:'ICU',floor:'4',dailyRate:8500,beds:Array.from({length:6},(_,i)=>({id:'b-c'+i,bedNumber:'CCU-'+(i+1),status:i<4?'OCCUPIED':'AVAILABLE'}))},
 {id:'w-3',name:'Private Cabin',wardType:'PRIVATE',floor:'5',dailyRate:6000,beds:Array.from({length:8},(_,i)=>({id:'b-p'+i,bedNumber:'P-'+(i+1),status:i<3?'OCCUPIED':'AVAILABLE'}))},
];
const demoAppointments = demoPatients.slice(0,4).map((p,i)=>({id:'apt-'+(i+1),queueNumber:'Q-'+String(i+1).padStart(3,'0'),patientId:p.id,patient:p,doctorId:demoEmployees[i%3].id,doctor:demoEmployees[i%3],scheduledAt:new Date(Date.now()+(i-1)*3600000).toISOString(),reason:['Cardiology follow-up','General consultation','Child wellness','Blood pressure review'][i],status:['CONFIRMED','CHECKED_IN','SCHEDULED','COMPLETED'][i]}));
const demoAdmissions = demoPatients.slice(0,3).map((p,i)=>({id:'adm-'+(i+1),admissionCode:'ADM-DEMO-'+(100+i),patientId:p.id,patient:p,bed:{bedNumber:['A-01','CCU-02','P-01'][i],ward:{name:['General Ward A','Cardiac Care Unit','Private Cabin'][i]}},diagnosis:['Observation and supportive care','Cardiac monitoring','Post-operative recovery'][i],admittedAt:new Date(Date.now()-(i+1)*86400000).toISOString(),status:i===2?'DISCHARGED':'ADMITTED'}));
const demoLabs = demoPatients.slice(0,4).map((p,i)=>({id:'lab-'+(i+1),testCode:'LAB-DEMO-'+(i+1),patient:p,patientId:p.id,testName:['CBC','Lipid Profile','Blood Glucose','Liver Function Test'][i],status:['COMPLETED','PENDING','IN_PROGRESS','COMPLETED'][i],priority:i===1?'URGENT':'NORMAL',orderedAt:new Date(Date.now()-i*3600000).toISOString(),result:i===0?'Within reference range':null}));
const demoInvoices = demoPatients.slice(0,4).map((p,i)=>({id:'inv-'+(i+1),invoiceNumber:'INV-DEMO-'+(200+i),patient:p,patientId:p.id,total:[8500,4200,12600,3100][i],paid:[8500,2000,0,3100][i],status:['PAID','PARTIAL','PENDING','PAID'][i],createdAt:new Date(Date.now()-i*86400000).toISOString()}));
const makeRows = (key:string) => {
 const cfg = Object.values(CRUD_MODULES).flatMap(x=>x.resources).find(x=>x.key===key);
 if (!cfg) return [];
 const people=['Ayesha Rahman','Tanvir Hasan','Nusrat Jahan','Imran Khan','Farhana Akter'];
 return Array.from({length:5},(_,i)=>{
  const row:Record<string,unknown>={id:key+'-'+(i+1),createdAt:new Date(Date.now()-i*86400000).toISOString()};
  cfg.fields.forEach((f,j)=>{
   const n=f.name.toLowerCase();
   if (f.options?.length) row[f.name]=f.options[i%f.options.length];
   else if (f.type==='checkbox') row[f.name]=i%4!==3;
   else if (f.type==='number') row[f.name]=n.includes('score')?2+i:n.includes('price')||n.includes('cost')||n.includes('amount')?((i+1)*1250):n.includes('week')?20+i:n.includes('quantity')||n.includes('stock')?30+i: i+1;
   else if (n.includes('patient')) row[f.name]='DEMO-100'+(i+1);
   else if (n.includes('name')||n.includes('donor')||n.includes('visitor')) row[f.name]=people[i];
   else if (n.includes('date')||n.includes('expiry')) row[f.name]=new Date(Date.now()+(i+10)*86400000).toISOString().slice(0,10);
   else if (n.includes('status')) row[f.name]=['ACTIVE','PENDING','COMPLETED','IN_PROGRESS','AVAILABLE'][i];
   else if (n.includes('phone')) row[f.name]='+88017000010'+i;
   else if (n.includes('email')) row[f.name]='demo'+i+'@example.test';
   else row[f.name]=f.defaultValue!==undefined?f.defaultValue:(f.label+' demo '+(i+1));
  });
  return row;
 });
};
const loadRows=(key:string):any[]=>{try{return JSON.parse(localStorage.getItem('hms-demo-'+key)||'null')??(key==='patients'?demoPatients:makeRows(key))}catch{return key==='patients'?demoPatients:makeRows(key)}};
const saveRows=(key:string,rows:any[])=>localStorage.setItem('hms-demo-'+key,JSON.stringify(rows));
function demoApi<T>(path:string,init:RequestInit={}):T {
 const method=(init.method||'GET').toUpperCase();
 const url=new URL(path,'https://demo.local');
 const p=url.pathname;
 const body=init.body?JSON.parse(String(init.body)): {};
 const id=(p.split('/').pop()||'');
 const list=(rows:any[])=>rows;
 if(p.startsWith('/crud/')){
  const key=p.split('/')[2]; let rows=loadRows(key);
  if(method==='POST'){const row={...body,id:key+'-'+Date.now()};rows=[row,...rows];saveRows(key,rows);return row as T;}
  if(method==='PATCH'){rows=rows.map(r=>String(r.id)===id?{...r,...body}:r);saveRows(key,rows);return rows.find(r=>String(r.id)===id) as T;}
  if(method==='DELETE'){saveRows(key,rows.filter(r=>String(r.id)!==id));return {success:true} as T;}
  return rows as T;
 }
 if(p==='/patients'||p==='/patients/'||p.startsWith('/patients/')){let rows=loadRows('patients');if(method==='POST'){const row={...body,id:'p-'+Date.now(),patientCode:'DEMO-'+Date.now()};rows=[row,...rows];saveRows('patients',rows);return row as T;}if(method==='PATCH'){rows=rows.map(r=>String(r.id)===id?{...r,...body}:r);saveRows('patients',rows);return rows.find(r=>String(r.id)===id) as T;}if(p.split('/').length>2)return rows.find(r=>String(r.id)===id) as T;const q=(url.searchParams.get('search')||'').toLowerCase();return {items:rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q)),total:rows.length} as T;}
 if(p==='/employees'||p==='/employees/'){let rows=demoEmployees;if(method==='POST'){const row={...body,id:'e-'+Date.now(),employeeCode:'EMP-DEMO-'+Date.now()};return row as T;}if(method==='PATCH')return {...body,id} as T;return {items:rows,total:rows.length} as T;}
 if(p==='/departments'||p==='/departments/')return demoDepartments as T;
 if(p==='/appointments'||p==='/appointments/'){if(method==='POST')return {...body,id:'apt-'+Date.now(),status:'SCHEDULED'} as T;return demoAppointments as T;}
 if(p==='/wards'||p==='/wards/')return demoWards as T;
 if(p==='/admissions'||p==='/admissions/')return demoAdmissions as T;
 if(p.startsWith('/lab'))return demoLabs as T;
 if(p.startsWith('/billing')||p.startsWith('/invoices'))return demoInvoices as T;
 if(p.startsWith('/payments'))return demoInvoices.map((x,i)=>({id:'pay-'+i,receiptNumber:'RCPT-DEMO-'+i,patient:x.patient,amount:x.paid,method:['CASH','CARD','MOBILE_BANKING'][i%3],status:'COMPLETED'})) as T;
 if(p.startsWith('/emr'))return {patient:demoPatients[0],visits:demoAppointments,diagnoses:['Hypertension follow-up','Routine review'],vitals:{bloodPressure:'124/82',pulse:78,temperature:36.8,spo2:98},medications:['Demo medication A','Demo medication B'],notes:'Fictional inspection-only clinical record.'} as T;
 if(p.startsWith('/dashboard'))return {patients:1284,activeStaff:96,appointmentsToday:42,totalAppointments:836,admissions:78,occupancy:72,revenue:4850000,pendingLabs:18,emergencyQueue:7} as T;
 if(p.startsWith('/ops/')||p.startsWith('/enterprise/'))return {mode:'DEMO',summary:'Fictional sample records for inspection only',records:makeRows(p.split('/')[2]||'sample'),metrics:{total:makeRows(p.split('/')[2]||'sample').length,active:3,pending:2,completed:4},updatedAt:new Date().toISOString()} as T;
 if(p.startsWith('/auth/'))return {} as T;
 return {mode:'DEMO',message:'Fictional demo data',items:[]} as T;
}

export async function apiFetch<T>(path:string,init:RequestInit={}):Promise<T>{
 if(isPagesDemo()) return demoApi<T>(path,init);
 const token=useAuthStore.getState().accessToken;
 const headers=new Headers(init.headers);
 if(!headers.has('Content-Type')&&!(init.body instanceof FormData))headers.set('Content-Type','application/json');
 if(token)headers.set('Authorization',`Bearer ${token}`);
 const res=await fetch(`/api${path}`,{...init,headers});
 if(res.status===401&&path!=='/auth/login'){
  const refreshToken=useAuthStore.getState().refreshToken;
  if(refreshToken){const r=await fetch('/api/auth/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken})});if(r.ok){const json=(await r.json()) as ApiEnvelope<{accessToken:string}>;useAuthStore.getState().setAccessToken(json.data.accessToken);headers.set('Authorization',`Bearer ${json.data.accessToken}`);const retry=await fetch(`/api${path}`,{...init,headers});const retryJson=(await retry.json()) as ApiEnvelope<T>;if(!retryJson.success)throw new Error(retryJson.error??'Request failed');return retryJson.data;}}
  useAuthStore.getState().logout();
 }
 const json=(await res.text().then(t=>{if(!t)throw new Error('Backend API is not responding on port 3001. Run START_HMS.bat.');return JSON.parse(t);})) as ApiEnvelope<T>;
 if(!res.ok||!json.success)throw new Error(json.error??'Request failed');
 return json.data;
}
export async function downloadAuthedFile(path:string,filename:string){
 if(isPagesDemo()){const blob=new Blob(['DEMO MODE - fictional inspection data only.'],{type:'text/plain'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename.replace(/\.pdf$/i,'.txt');a.click();URL.revokeObjectURL(url);return;}
 const token=useAuthStore.getState().accessToken;const res=await fetch(`/api${path}`,{headers:token?{Authorization:`Bearer ${token}`}:{}});if(!res.ok)throw new Error('Export failed');const blob=await res.blob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
