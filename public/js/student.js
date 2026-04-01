// public/js/student.js
async function loadStudent(){
  try{
    const meRes = await fetch('/api/me');
    if(!meRes.ok){ window.location.href='./login.html'; return; }
    const enrollRes = await fetch('/api/student/enrollment');
    if(!enrollRes.ok){ window.location.href='./login.html'; return; }

    const me = await meRes.json();
    const enr = await enrollRes.json();

    const div = document.getElementById('studentInfo');
    div.innerHTML = `
      <table>
        <tbody>
          <tr><th style="background:#fafafa;color:#333;">Name</th><td>${me.name}</td></tr>
          <tr><th style="background:#fafafa;color:#333;">Email</th><td>${enr.email}</td></tr>
          <tr><th style="background:#fafafa;color:#333;">Phone</th><td>${enr.phone}</td></tr>
          <tr><th style="background:#fafafa;color:#333;">Course</th><td>${enr.course}</td></tr>
          <tr><th style="background:#fafafa;color:#333;">Enrolled On</th><td>${new Date(enr.created_at).toLocaleString()}</td></tr>
        </tbody>
      </table>
    `;
  }catch(e){
    alert('Failed to load student data');
  }
}

async function logout(){
  await fetch('/api/logout',{method:'POST'});
  window.location.href='./login.html';
}

document.addEventListener('DOMContentLoaded', ()=>{
  loadStudent();
  const btn = document.getElementById('logoutBtn');
  if(btn) btn.addEventListener('click', logout);
});
