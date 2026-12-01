import {NextRequest,NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {getGoogleSession} from '@/lib/google-auth';
export const runtime='nodejs';
const MAX_BYTES=5*1024*1024;
export async function POST(req:NextRequest){
 const user=await getGoogleSession();if(!user)return NextResponse.json({error:'Google sign-in irakenewe.'},{status:401});
 const cloud=(process.env.CLOUDINARY_CLOUD_NAME||'').trim(),key=(process.env.CLOUDINARY_API_KEY||'').trim(),secret=(process.env.CLOUDINARY_API_SECRET||'').trim();
 if(!cloud||!key||!secret)return NextResponse.json({error:'Image storage ntirashyirwaho. Shyira CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY na CLOUDINARY_API_SECRET muri server environment.'},{status:503});
 let form:FormData;try{form=await req.formData();}catch{return NextResponse.json({error:'Form-data ntiyemewe.'},{status:400});}
 const file=form.get('file');if(!(file instanceof File))return NextResponse.json({error:'Hitamo ifoto.'},{status:400});
 if(file.size<=0||file.size>MAX_BYTES)return NextResponse.json({error:'Ifoto igomba kuba munsi ya 5MB.'},{status:413});
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))return NextResponse.json({error:'Tanga ifoto ya JPG, PNG cyangwa WEBP gusa.'},{status:415});
 const timestamp=Math.floor(Date.now()/1000),folder='hoziana-marketplace';
 const signature=createHash('sha1').update('folder='+folder+'&timestamp='+timestamp+secret).digest('hex');
 const out=new FormData();out.set('file',file);out.set('api_key',key);out.set('timestamp',String(timestamp));out.set('folder',folder);out.set('signature',signature);
 try{
  const response=await fetch('https://api.cloudinary.com/v1_1/'+encodeURIComponent(cloud)+'/image/upload',{method:'POST',body:out,signal:AbortSignal.timeout(20000)});
  const data=await response.json() as {secure_url?:string;public_id?:string;error?:{message?:string}};
  if(!response.ok||!data.secure_url)return NextResponse.json({error:'Ifoto ntiyabitswe. Ongera ugerageze.'},{status:502});
  return NextResponse.json({url:data.secure_url,publicId:data.public_id},{status:201});
 }catch(error){console.error('Marketplace image upload failed',error);return NextResponse.json({error:'Image storage ntiyabonetse.'},{status:502});}
}