const envelope = document.getElementById("envelope");
const details = document.getElementById("details");
const hint = document.getElementById("hint");
const moreBtn = document.getElementById("moreBtn");
function openEnvelope(){envelope.classList.add("open");hint.textContent="دعوت‌نامه شما آماده است";}
envelope.addEventListener("click", openEnvelope);
envelope.addEventListener("keydown", e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openEnvelope();}});
moreBtn.addEventListener("click", e=>{e.stopPropagation();details.classList.remove("hidden");details.scrollIntoView({behavior:"smooth",block:"start"});});
document.getElementById("rsvpForm").addEventListener("submit", async e=>{
  e.preventDefault();
  const msg=document.getElementById("formMessage");
  const attending=document.querySelector('input[name="attending"]:checked');
  if(!attending){msg.textContent="لطفاً وضعیت حضور را انتخاب کنید.";return;}
  const data={name:document.getElementById("name").value,count:Number(document.getElementById("count").value),attending:attending.value==="yes"};
  msg.textContent="در حال ثبت اطلاعات...";
  try{
    const r=await fetch("/api/rsvp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    const result=await r.json();
    if(!r.ok)throw new Error(result.error||"ثبت اطلاعات انجام نشد.");
    msg.textContent="اطلاعات با موفقیت ثبت شد ❤️";
    e.target.reset();document.getElementById("count").value=1;
  }catch(err){msg.textContent=err.message||"ارتباط با سرور برقرار نشد.";}
});