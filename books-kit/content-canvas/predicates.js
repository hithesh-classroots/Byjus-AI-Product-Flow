/* Content Canvas 2.5.0 · predicates: the one rule language the limits (components/limits.json), the board validator
   (board.js) and the router (router.js, components/routes.json) are written in. A predicate is JSON, read the same by a
   person and a machine, and it answers true, false or null: null when a value it reads is not given, so a rule about a
   number nobody named neither passes nor fails. Same input, same answer: no clock, no randomness, no I/O.

   == and != and in treat a value not given as unequal; the order tests (< <= > >=) answer null for it.
   Operands: a number, true or false; a string is a path into the subject ("a", "values.denominator", "numbers.b",
   "$" the current item of every/some, "$i" its index); {"lit": x} is a literal (a string, a list).
   Arithmetic: {"+":[x,y,...]} {"-":[x,y]} {"*":[x,y,...]} {"/":[x,y]} {"%":[x,y]} {"floor": x} {"pow":[x,y]} {"len": x} {"min":[...]} {"max":[...]}
     {"digits": x} (digits of a whole number), {"sum": x} and {"product": x} (of a list; an empty list's product is 1), {"gcd":[x,y]},
     {"wholes": x} (x a list of denominators: the length, in wholes, of unit pieces 1/d laid end to end, to 1e-9, so 5/6 + 2/12 == 1).
   Tests: {"<":[x,y]} {"<=":[..]} {">":[..]} {">=":[..]} {"==":[..]} {"!=":[..]} {"in":[x,[...]]} {"int": x} {"given": x}
     {"includes":[list,x]} {"overlaps":[list,list]} {"evenly": x} (x a list of cuts across a whole, as fractions between 0 and 1:
     true when the parts they make are equal, within half a percent of the whole).
   Logic: {"all":[p,...]} {"any":[p,...]} {"not": p} {"if":[p,then,else]} {"every":[list,p]} {"some":[list,p]}. */
(function(global){'use strict';
 const OPS=new Set(['+','-','*','/','%','floor','pow','len','min','max','digits','sum','product','gcd','<','<=','>','>=','==','!=','in','int','given','includes','overlaps','evenly','all','any','not','if','every','some','lit','obj','concat','same','within','wholes']);
 function path(subject,p,scope){if(p==='$')return scope.$;if(p==='$i')return scope.$i;let v=p.startsWith('$.')?scope.$:subject;for(const k of(p.startsWith('$.')?p.slice(2):p).split('.')){if(v==null)return undefined;v=v[k]}return v}
 const num=x=>typeof x==='number'&&Number.isFinite(x);
 const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b)[a,b]=[b,a%b];return a};
 function val(e,s,sc){
  if(e===null||typeof e==='number'||typeof e==='boolean')return e;
  if(typeof e==='string')return path(s,e,sc);
  if(Array.isArray(e))return e.map(x=>val(x,s,sc));
  const [op]=Object.keys(e);if(Object.keys(e).length!==1||!OPS.has(op))throw Error('Not a predicate: '+JSON.stringify(e));
  const a=e[op];
  if(op==='lit')return a;
  const V=x=>val(x,s,sc),list=()=>[].concat(a).map(V),nums=()=>{const l=list();return l.every(num)?l:undefined};
  switch(op){
   case'+':{const l=nums();return l&&l.reduce((x,y)=>x+y,0)}
   case'*':{const l=nums();return l&&l.reduce((x,y)=>x*y,1)}
   case'-':{const l=nums();return l&&l[0]-l[1]}
   case'/':{const l=nums();return l&&l[1]!==0?l[0]/l[1]:undefined}
   case'%':{const l=nums();return l&&l[1]!==0?l[0]%l[1]:undefined}
   case'pow':{const l=nums();return l&&l[0]**l[1]}
   case'floor':{const x=V(a);return num(x)?Math.floor(x):undefined}
   case'min':{const l=nums();return l&&Math.min(...l)}
   case'max':{const l=nums();return l&&Math.max(...l)}
   case'gcd':{const l=nums();return l&&gcd(l[0],l[1])}
   case'len':{const x=V(a);return x==null?undefined:x.length}
   case'wholes':{const x=V(a);return Array.isArray(x)&&x.every(d=>num(d)&&d>0)?Math.round(x.reduce((p,d)=>p+1/d,0)*1e9)/1e9:undefined} // a fill-whole's filling, in wholes
   case'sum':{const x=V(a);return Array.isArray(x)&&x.every(num)?x.reduce((p,q)=>p+q,0):undefined}
   case'product':{const x=V(a);return Array.isArray(x)&&x.every(num)?x.reduce((p,q)=>p*q,1):undefined}
   case'concat':{const l=list();return l.every(Array.isArray)?[].concat(...l):undefined} // lists joined: {concat:[[first], 'need.numbers.tray']}
   case'obj':{if(!a||typeof a!=='object'||Array.isArray(a))return undefined;const o={};for(const[k,v]of Object.entries(a)){const x=V(v);if(x===undefined)return undefined;o[k]=x}return o} // an object built from values: {obj:{pieces:'numbers.pieces'}}
   case'digits':{const x=V(a);return num(x)?String(Math.trunc(Math.abs(x))).length:undefined}
   default:return test(e,s,sc)}
 }
 // three-valued: true, false or null (unknown)
 function test(e,s,sc={}){
  if(typeof e==='boolean')return e;
  const [op]=Object.keys(e),a=e[op],V=x=>val(x,s,sc);
  const cmp=f=>{const[x,y]=a.map(V);if(x===undefined||y===undefined)return null;return f(x,y)};
  switch(op){
   case'<':return cmp((x,y)=>x<y);case'<=':return cmp((x,y)=>x<=y);case'>':return cmp((x,y)=>x>y);case'>=':return cmp((x,y)=>x>=y);
   // == and != are about what is stated: a value not given is not equal to a literal (and two not given are equal)
   case'==':{const[x,y]=a.map(V);return JSON.stringify(x)===JSON.stringify(y)}case'!=':{const[x,y]=a.map(V);return JSON.stringify(x)!==JSON.stringify(y)}
   case'in':{const x=V(a[0]),l=V(a[1]);if(x===undefined)return false;return Array.isArray(l)&&l.some(y=>JSON.stringify(y)===JSON.stringify(x))}
   case'includes':{const l=V(a[0]),x=V(a[1]);if(l===undefined||x===undefined)return null;return Array.isArray(l)&&l.some(y=>JSON.stringify(y)===JSON.stringify(x))}
   case'overlaps':{const l=V(a[0]),m=V(a[1]);if(l===undefined||m===undefined)return null;return[].concat(l).some(x=>[].concat(m).includes(x))}
   case'evenly':{const l=V(a);if(l===undefined)return null;if(!Array.isArray(l)||!l.every(num))return false;const b=[0,...[...l].sort((x,y)=>x-y),1],g=b.slice(1).map((x,i)=>x-b[i]);return g.every(x=>Math.abs(x-1/g.length)<=.005)}
   case'int':{const x=V(a);return x===undefined?null:Number.isInteger(x)}
   case'given':{const x=V(a);return x!==undefined&&x!==null}
   case'all':{let u=false;for(const p of a){const r=test(p,s,sc);if(r===false)return false;if(r===null)u=true}return u?null:true}
   case'any':{let u=false;for(const p of a){const r=test(p,s,sc);if(r===true)return true;if(r===null)u=true}return u?null:false}
   case'not':{const r=test(a,s,sc);return r===null?null:!r}
   case'if':{const c=test(a[0],s,sc);if(c===null)return null;return test(c?a[1]:a[2]??true,s,sc)}
   // the same members, in any order, each as often: {same: ['values.shaded', '$']} (a set, such as the things of a group)
   case'same':{const[x,y]=a.map(V);if(x===undefined||y===undefined)return null;if(!Array.isArray(x)||!Array.isArray(y)||x.length!==y.length)return false;const k=z=>z.map(q=>JSON.stringify(q)).sort().join('|');return k(x)===k(y)}
   // every member of the first is in the second: {within: ['values.shaded', '$']} (what is shaded lies inside one group)
   case'within':{const[x,y]=a.map(V);if(x===undefined||y===undefined)return null;if(!Array.isArray(x)||!Array.isArray(y))return false;const k=new Set(y.map(q=>JSON.stringify(q)));return x.every(q=>k.has(JSON.stringify(q)))}
   case'every':case'some':{const l=V(a[0]);if(l===undefined)return null;if(!Array.isArray(l))return false;const rs=l.map((x,i)=>test(a[1],s,{...sc,$:x,$i:i}));
    if(op==='every')return rs.includes(false)?false:rs.includes(null)?null:true;return rs.includes(true)?true:rs.includes(null)?null:false}
   default:{const x=val(e,s,sc);return x===undefined?null:!!x}}
 }
 // the paths a predicate reads (for the vocabulary check and for saying what a refusal is about)
 function reads(e,out=new Set()){if(typeof e==='string'){if(!e.startsWith('$'))out.add(e)}else if(Array.isArray(e))e.forEach(x=>reads(x,out));else if(e&&typeof e==='object'){const[op]=Object.keys(e);if(op==='obj')Object.values(e.obj||{}).forEach(x=>reads(x,out));else if(op!=='lit')reads(e[op],out)}return out}
 // a predicate as words, for a refusal a person or a model reads
 function say(e){if(typeof e==='string')return e;if(typeof e!=='object'||e===null)return JSON.stringify(e);if(Array.isArray(e))return'['+e.map(say).join(', ')+']';const[op]=Object.keys(e),a=e[op];
  if(op==='lit')return JSON.stringify(a);if(op==='obj')return'{'+Object.entries(a).map(([k,v])=>k+': '+say(v)).join(', ')+'}';if(['<','<=','>','>=','==','!='].includes(op))return say(a[0])+' '+op+' '+say(a[1]);
  if(op==='in')return say(a[0])+' is one of '+say(a[1]);if(op==='all')return a.map(say).join(' and ');if(op==='any')return'('+a.map(say).join(' or ')+')';if(op==='not')return'not ('+say(a)+')';
  if(op==='every')return'every '+say(a[0])+': '+say(a[1]);if(op==='some')return'some '+say(a[0])+': '+say(a[1]);return op+'('+[].concat(a).map(say).join(', ')+')'}
 const api=Object.freeze({test,value:val,reads,say});
 global.ContentCanvasPredicates=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
