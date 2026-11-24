// A small mathematical expression parser. No eval, Function or JavaScript execution.
const functions: Record<string,(x:number)=>number> = {sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,abs:Math.abs,ln:Math.log,log:Math.log10,exp:Math.exp,floor:Math.floor,ceil:Math.ceil};
type Fn=(x:number)=>number;
export function compile(expression:string):Fn {
 const input=expression.toLowerCase().replace(/^\s*y\s*=\s*/,'').replace(/π/g,'pi').replace(/\s/g,'');
 if(!input||input.length>180)throw new Error('Enter a function up to 180 characters.');
 const tokens=input.match(/(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?|[a-z]+|[()+\-*/^]/g)||[];
 if(tokens.join('')!==input||tokens.length>150)throw new Error('Unsupported expression. Use explicit multiplication, e.g. 2*x.');
 let i=0; const peek=()=>tokens[i]; const take=()=>tokens[i++];
 function atom():Fn {const t=take();if(!t)throw new Error('Incomplete expression.');if(t==='('){const f=sum();if(take()!==')')throw new Error('Missing closing bracket.');return f;}if(t==='x')return x=>x;if(t==='pi')return ()=>Math.PI;if(t==='e')return ()=>Math.E;if(/^\d|^\./.test(t)){const n=Number(t);return ()=>n;}if(Object.hasOwn(functions,t)){if(take()!=='(')throw new Error('Use parentheses after functions.');const f=sum();if(take()!==')')throw new Error('Missing closing bracket.');return x=>functions[t](f(x));}throw new Error('Unknown term: '+t);}
 function power():Fn{const a=atom();if(peek()==='^'){take();const b=unary();return x=>a(x)**b(x);}return a;}
 function unary():Fn{if(peek()==='-'){take();const f=unary();return x=>-f(x);}if(peek()==='+'){take();return unary();}return power();}
 function product():Fn{let f=unary();while(peek()==='*'||peek()==='/'){const op=take(),a=f,b=unary();f=x=>op==='*'?a(x)*b(x):a(x)/b(x);}return f;}
 function sum():Fn{let f=product();while(peek()==='+'||peek()==='-'){const op=take(),a=f,b=product();f=x=>op==='+'?a(x)+b(x):a(x)-b(x);}return f;}
 const f=sum();if(i!==tokens.length)throw new Error('Unexpected token: '+peek()+'. Use explicit multiplication.');return f;
}
