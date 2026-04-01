// public/js/admin.js
async function adminLogin(e){
  e.preventDefault();
  const payload = {
    username: document.getElementById('adminUsername').value.trim(),
    password: document.getElementById('adminPassword').value
  };
  const res = await fetch('/api/admin/login', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
  });
  const data = await res.json();
  if(res.ok){
    document.getElementById('adminLoginCard').style.display='none';
    document.getElementById('adminDashboard').style.display='block';
    await refreshStats();
    await refreshStudents();
  }else{
    alert(data.error || 'Admin login failed');
  }
}

async function refreshStats(){
  const res = await fetch('/api/admin/stats');
  if(!res.ok) return;
  const stats = await res.json();
  const courses = ['Kathak','Hip Hop','Indian Classical','Ballet'];
  const map = Object.fromEntries(courses.map(c=>[c,0]));
  stats.forEach(s => map[s.course] = s.count);
  const bar = document.getElementById('statsBar');
  bar.innerHTML = courses.map(c=>`
    <div class="tile">
      <div class="name">${c}</div>
      <div class="num">${map[c]}</div>
    </div>
  `).join('');
}

function studentRow(s){
  return `
    <tr data-id="${s.id}">
      <td><input class="input" value="${s.name}"></td>
      <td>${s.username}</td>
      <td><input class="input" value="${s.email}"></td>
      <td><input class="input" value="${s.phone}"></td>
      <td>
        <select class="input">
          <option ${s.course==='Kathak'?'selected':''}>Kathak</option>
          <option ${s.course==='Hip Hop'?'selected':''}>Hip Hop</option>
          <option ${s.course==='Indian Classical'?'selected':''}>Indian Classical</option>
          <option ${s.course==='Ballet'?'selected':''}>Ballet</option>
        </select>
      </td>
      <td>
        <button class="btn btn-save" style="padding:8px 10px;margin-right:6px;">Save</button>
        <button class="btn btn-del" style="padding:8px 10px;background:#444;">Delete</button>
      </td>
    </tr>
  `;
}

async function refreshStudents(){
  const res = await fetch('/api/admin/students');
  if(!res.ok) return;
  const data = await res.json();
  const tbody = document.querySelector('#studentsTable tbody');
  tbody.innerHTML = data.map(studentRow).join('');

  tbody.querySelectorAll('.btn-save').forEach(btn=>{
    btn.addEventListener('click', async (e)=>{
      const tr = e.target.closest('tr');
      const id = tr.getAttribute('data-id');
      const [nameEl, , emailEl, phoneEl, courseSel] = tr.querySelectorAll('td');
      const payload = {
        name: nameEl.querySelector('input').value.trim(),
        email: emailEl.querySelector('input').value.trim(),
        phone: phoneEl.querySelector('input').value.trim(),
        course: courseSel.querySelector('select').value
      };
      const resp = await fetch(`/api/admin/students/${id}`, {
        method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
      });
      const out = await resp.json();
      if(resp.ok){
        await refreshStats();
        alert('Saved');
      }else{
        alert(out.error || 'Save failed');
      }
    });
  });

  tbody.querySelectorAll('.btn-del').forEach(btn=>{
    btn.addEventListener('click', async (e)=>{
      if(!confirm('Delete this student?')) return;
      const tr = e.target.closest('tr');
      const id = tr.getAttribute('data-id');
      const resp = await fetch(`/api/admin/students/${id}`, { method:'DELETE' });
      const out = await resp.json();
      if(resp.ok){
        tr.remove();
        await refreshStats();
      }else{
        alert(out.error || 'Delete failed');
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', ()=>{
  const f = document.getElementById('adminLoginForm');
  if(f) f.addEventListener('submit', adminLogin);
});
