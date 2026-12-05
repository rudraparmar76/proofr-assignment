import { BoardError } from './profile.js';
const sections={education:'education',experience:'employers',employment:'employers',employers:'employers','work experience':'employers',
  'professional experience':'employers',skills:'skills','technical skills':'skills',interests:'interests',projects:'projects','selected projects':'projects','personal projects':'projects'};

export function extractFacts(text) {
  if(typeof text!=='string' || !text.trim() || text.length>60000) throw new BoardError('Paste up to 60,000 characters of résumé text.');
  const facts={name:'',education:'',employers:'',skills:'',interests:'',projects:[]};
  let section='', project;
  for(const raw of text.split(/\r?\n/)) {
    let line=raw.trim();
    if(!line) continue;
    const header=line.match(/^([\w ]+?)(?:\s*:\s*(.*)|$)/);
    const key=sections[header?.[1]?.trim().toLowerCase()];
    if(key){section=key;project=null;line=header[2]?.trim()||'';if(!line)continue;}
    if(section==='projects'){
      if(/^(?:[-•*–]|(?:I |We )?(?:built|developed|designed|wrote|implemented|created|led|tested)\b)/i.test(line) && project){
        project.original+=(project.original?'\n':'')+line;
        project.contribution=project.original;
      } else {
        const [title,...bullet]=line.replace(/^Project\s*:\s*/i,'').split(/\s+[—–]\s+|:\s+/);
        project={name:title,original:bullet.join(': '),contribution:bullet.join(': ')};
        facts.projects.push(project);
      }
    } else if(section) facts[section]+=(facts[section]?'\n':'')+line;
    else if(!facts.name) facts.name=line.replace(/^Name:\s*/i,'');
  }
  return facts;
}

export async function readPdf(encoded) {
  if(typeof encoded!=='string' || encoded.length>7_000_000) throw new BoardError('Choose a PDF of up to 5 MB or paste its text.');
  let pdf;
  try {
    const {getDocumentProxy,extractText}=await import('unpdf');
    const buffer=Buffer.from(encoded,'base64');
    if(buffer.length>5*1024*1024 || !buffer.subarray(0,1024).includes('%PDF-')) throw Error();
    pdf=await getDocumentProxy(new Uint8Array(buffer),{isEvalSupported:false});
    if(pdf.numPages>30) throw Error();
    const {text}=await extractText(pdf,{mergePages:true});
    return extractFacts(text);
  } catch {throw new BoardError('Could not read this PDF. Paste its text or enter your projects below.');}
  finally {await pdf?.loadingTask.destroy();}
}
