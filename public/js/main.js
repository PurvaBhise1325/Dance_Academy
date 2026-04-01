// public/js/main.js
async function registerHandler(e){
  e.preventDefault();
  const payload = {
    name: document.getElementById('name').value.trim(),
    username: document.getElementById('username').value.trim(),
    email: document.getElementById('email').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    course: document.getElementById('course').value,
    password: document.getElementById('password').value
  };
  const res = await fetch('/api/register', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
  });
  const data = await res.json();
  if(res.ok){
    alert('Registration successful, continue to login.');
    window.location.href = './login.html';
  }else{
    alert(data.error || 'Registration failed');
  }
}

async function loginHandler(e){
  e.preventDefault();
  const payload = {
    identifier: document.getElementById('identifier').value.trim(),
    password: document.getElementById('password').value
  };
  const res = await fetch('/api/login', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
  });
  const data = await res.json();
  if(res.ok){
    window.location.href = './student.html';
  }else{
    alert(data.error || 'Login failed');
  }
}

document.addEventListener('DOMContentLoaded', ()=>{
  const regForm = document.getElementById('registerForm');
  if(regForm) regForm.addEventListener('submit', registerHandler);

  const loginForm = document.getElementById('loginForm');
  if(loginForm) loginForm.addEventListener('submit', loginHandler);
});