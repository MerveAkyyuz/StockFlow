const LS_PRODUCTS = "smartStockProducts_v3";
const LS_HISTORY = "smartStockHistory_v3";
const LS_CATEGORIES = "smartStockCategories_v3";
const LS_ROLE = "smartStockRole_v3";
let products = JSON.parse(localStorage.getItem(LS_PRODUCTS) || "[]");
let history = JSON.parse(localStorage.getItem(LS_HISTORY) || "[]");
let categories = JSON.parse(localStorage.getItem(LS_CATEGORIES) || '["Elektronik","Kırtasiye","Gıda","Temizlik","Diğer"]');
let selectedImage = "";
let currentRole = localStorage.getItem(LS_ROLE) || "admin";
let categoryChart, riskChart, valueChart, topValueChart;
const $ = (id) => document.getElementById(id);
const today = () => new Date().toLocaleString("tr-TR");
const formatMoney = (value) => `${Number(value || 0).toFixed(2)} ₺`;
const stockValue = (p) => Number(p.stock || 0) * Number(p.price || 0);
const save = () => localStorage.setItem(LS_PRODUCTS, JSON.stringify(products));
const saveHistory = () => localStorage.setItem(LS_HISTORY, JSON.stringify(history));
const saveCategories = () => localStorage.setItem(LS_CATEGORIES, JSON.stringify(categories));

function showToast(message, type="success"){
  const box = document.createElement("div");
  box.className = `app-toast ${type}`;
  box.textContent = message;
  $("toastContainer").appendChild(box);
  setTimeout(()=>box.remove(), 3200);
}
function addHistory(text, type="info"){
  history.unshift({ id: crypto.randomUUID(), text, type, date: today() });
  history = history.slice(0, 100);
  saveHistory();
}
function riskInfo(p){
  const decreasing = p.movements?.filter(m => m.change < 0).length || 0;
  const frequent = p.movements?.length >= 4;
  const critical = Number(p.stock) <= Number(p.critical);
  const nearCritical = Number(p.stock) <= Number(p.critical) * 1.5;
  if(critical) return {level:"critical", badge:"Kritik stok", text:"Bu ürün kritik seviyede!", cls:"badge-soft-danger"};
  if(decreasing >= 3 || (frequent && nearCritical)) return {level:"risk", badge:"Yakında tükenebilir", text:"Bu ürün yakında tükenecek.", cls:"badge-soft-warning"};
  if(nearCritical) return {level:"risk", badge:"Takip edilmeli", text:"Stok kritik eşiğe yaklaşıyor.", cls:"badge-soft-warning"};
  return {level:"safe", badge:"Güvenli", text:"Stok seviyesi normal.", cls:"badge-soft-success"};
}
function productStatusBadge(status){
  if(status === "Aktif") return "bg-success-lt";
  if(status === "Pasif") return "bg-secondary-lt";
  return "bg-warning-lt";
}
function renderCategories(){
  $("category").innerHTML = categories.map(c=>`<option>${c}</option>`).join("");
  $("filterCategory").innerHTML = `<option value="">Tüm kategoriler</option>` + categories.map(c=>`<option>${c}</option>`).join("");
}
function renderMovementProducts(){
  $("movementProduct").innerHTML = products.map(p=>`<option value="${p.id}">${p.name} (${p.stock} adet)</option>`).join("") || `<option value="">Ürün yok</option>`;
}
function validateProduct(name, stock, critical, price, id=""){
  if(!name) return "Ürün adı boş bırakılamaz.";
  if(stock < 0) return "Stok negatif olamaz.";
  if(critical < 1) return "Kritik eşik en az 1 olmalı.";
  if(price <= 0) return "Ürün fiyatı 0'dan büyük olmalı.";
  const exists = products.some(p=>p.name.toLowerCase() === name.toLowerCase() && p.id !== id);
  if(exists) return "Aynı ürün adıyla ikinci ürün eklenemez.";
  return "";
}
function filteredProducts(){
  const search = $("searchInput").value.toLowerCase();
  const cat = $("filterCategory").value;
  const status = $("filterStatus").value;
  const risk = $("filterRisk").value;
  return products.filter(p => {
    const r = riskInfo(p).level;
    return (!search || p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search)) &&
      (!cat || p.category === cat) && (!status || p.status === status) && (!risk || r === risk);
  });
}
function render(){
  renderCategories();
  renderMovementProducts();
  applyRole();
  const filtered = filteredProducts();
  $("productTable").innerHTML = filtered.map(p => {
    const r = riskInfo(p);
    const rowClass = r.level === "critical" ? "risk-row-critical" : r.level === "risk" ? "risk-row-warning" : "";
    const img = p.image ? `<img class="product-img" src="${p.image}" alt="${p.name}">` : `<div class="placeholder-img">📦</div>`;
    const adminButtons = currentRole === "admin" ? `<button class="btn btn-sm btn-outline-primary" onclick="editProduct('${p.id}')">Düzenle</button> <button class="btn btn-sm btn-outline-danger" onclick="deleteProduct('${p.id}')">Sil</button>` : "";
    return `<tr class="${rowClass}">
      <td><div class="d-flex align-items-center gap-2">${img}<div><strong>${p.name}</strong><div class="text-secondary small">${p.id.slice(0,8)}</div></div></div></td>
      <td>${p.category}</td><td><strong>${p.stock}</strong> <span class="text-secondary small">/ eşik ${p.critical}</span></td>
      <td><strong>${formatMoney(p.price)}</strong></td><td>${formatMoney(stockValue(p))}</td>
      <td><span class="badge ${productStatusBadge(p.status)}">${p.status}</span></td>
      <td><span class="badge ${r.cls}">${r.badge}</span><div class="small text-secondary mt-1">${r.text}</div></td>
      <td><div class="small">${p.createdAt}</div><div class="text-secondary small">Güncelleme: ${p.updatedAt}</div></td>
      <td class="text-end"><button class="btn btn-sm btn-outline-info" onclick="showDetail('${p.id}')">Detay</button> ${adminButtons}</td>
    </tr>`;
  }).join("") || `<tr><td colspan="9" class="text-center text-secondary p-4">Ürün bulunamadı.</td></tr>`;
  updateStats(); renderHistory(); renderCharts(); renderBanner();
}
function updateStats(){
  $("statTotal").textContent = products.length;
  $("statStock").textContent = products.reduce((s,p)=>s+Number(p.stock),0);
  $("totalStockValue").textContent = formatMoney(products.reduce((s,p)=>s+stockValue(p),0));
  $("statCritical").textContent = products.filter(p=>riskInfo(p).level === "critical").length;
  $("statRisk").textContent = products.filter(p=>riskInfo(p).level === "risk").length;
}
function renderBanner(){
  const criticals = products.filter(p=>riskInfo(p).level === "critical");
  if(!criticals.length){ $("criticalBanner").classList.add("d-none"); return; }
  $("criticalBannerText").innerHTML = `<strong>Kritik Stok Bildirimi:</strong> ${criticals.map(p=>p.name).join(", ")} ürünlerinde stok kritik seviyede.`;
  $("criticalBanner").classList.remove("d-none");
}
function renderHistory(){
  $("historyList").innerHTML = history.slice(0,14).map(h => `<div class="list-group-item"><div>${h.text}</div><div class="history-time">${h.date} • ${h.type}</div></div>`).join("") || `<div class="list-group-item text-secondary">Henüz stok hareketi yok.</div>`;
}
function renderCharts(){
  const cats = [...new Set(products.map(p=>p.category))];
  const catData = cats.map(c=>products.filter(p=>p.category===c).reduce((s,p)=>s+Number(p.stock),0));
  const valueData = cats.map(c=>products.filter(p=>p.category===c).reduce((s,p)=>s+stockValue(p),0));
  const counts = [products.filter(p=>riskInfo(p).level==="safe").length, products.filter(p=>riskInfo(p).level==="risk").length, products.filter(p=>riskInfo(p).level==="critical").length];
  const top = [...products].sort((a,b)=>stockValue(b)-stockValue(a)).slice(0,5);
  categoryChart?.destroy(); riskChart?.destroy(); valueChart?.destroy(); topValueChart?.destroy();
  categoryChart = new Chart($("categoryChart"), {type:"bar", data:{labels:cats, datasets:[{label:"Stok", data:catData}]}, options:{plugins:{legend:{display:false}}, responsive:true}});
  riskChart = new Chart($("riskChart"), {type:"doughnut", data:{labels:["Güvenli","Riskli","Kritik"], datasets:[{data:counts}]}, options:{responsive:true}});
  valueChart = new Chart($("valueChart"), {type:"bar", data:{labels:cats, datasets:[{label:"Stok Değeri", data:valueData}]}, options:{plugins:{legend:{display:false}}, responsive:true}});
  topValueChart = new Chart($("topValueChart"), {type:"bar", data:{labels:top.map(p=>p.name), datasets:[{label:"Toplam Değer", data:top.map(p=>stockValue(p))}]}, options:{indexAxis:"y", plugins:{legend:{display:false}}, responsive:true}});
}
function resetForm(){
  $("productForm").reset(); $("editId").value = ""; selectedImage = ""; $("formTitle").textContent = "Ürün Ekle"; $("cancelEditBtn").classList.add("d-none"); $("removeImageBtn").classList.add("d-none"); $("imagePreview").style.display="none"; $("previewText").style.display="block"; $("critical").value = 10; $("productPrice").value = "";
}
$("productForm").addEventListener("submit", e => {
  e.preventDefault();
  const id = $("editId").value, name = $("productName").value.trim(), category = $("category").value;
  const stock = Number($("stock").value), critical = Number($("critical").value), price = Number($("productPrice").value), status = $("status").value;
  const error = validateProduct(name, stock, critical, price, id);
  if(error){ showToast(error, "error"); return; }
  if(id){
    const p = products.find(x=>x.id===id); const oldStock = Number(p.stock);
    Object.assign(p,{name,category,stock,critical,price,status,image:selectedImage,updatedAt:today()});
    const change = stock - oldStock; p.movements = p.movements || [];
    if(change !== 0) p.movements.push({change,type:change>0?"Giriş":"Çıkış",note:"Form güncellemesi",date:today()});
    addHistory(`${name} güncellendi. Stok değişimi: ${change > 0 ? "+" : ""}${change}`, "güncelleme"); showToast("Ürün güncellendi.");
  }else{
    products.unshift({id:crypto.randomUUID(),name,category,stock,critical,price,status,image:selectedImage,createdAt:today(),updatedAt:today(),movements:[{change:stock,type:"Başlangıç",note:"Ürün oluşturuldu",date:today()}]});
    addHistory(`${name} ürünü eklendi. Başlangıç stok: ${stock}`, "ekleme"); showToast("Ürün eklendi.");
  }
  save(); resetForm(); render();
});
$("movementForm").addEventListener("submit", e=>{
  e.preventDefault();
  const p = products.find(x=>x.id === $("movementProduct").value); if(!p) return showToast("Önce ürün eklemelisin.", "error");
  const amount = Number($("movementAmount").value); if(amount <= 0) return showToast("Adet 0'dan büyük olmalı.", "error");
  const type = $("movementType").value, note = $("movementNote").value.trim();
  let change = amount; let label = "Stok girişi";
  if(type === "out"){ change = -amount; label = "Stok çıkışı"; }
  if(type === "return"){ change = amount; label = "İade"; }
  if(type === "waste"){ change = -amount; label = "Fire/Kayıp"; }
  if(Number(p.stock) + change < 0) return showToast("Stok miktarı eksiye düşemez.", "error");
  p.stock = Number(p.stock) + change; p.updatedAt = today(); p.movements = p.movements || []; p.movements.push({change,type:label,note,date:today()});
  addHistory(`${p.name}: ${label} (${change > 0 ? "+" : ""}${change}) ${note ? "- " + note : ""}`, "hareket");
  save(); $("movementForm").reset(); render(); showToast("Stok hareketi eklendi.");
});
$("imageInput").addEventListener("change", e => {
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader(); reader.onload = () => { selectedImage = reader.result; $("imagePreview").src = selectedImage; $("imagePreview").style.display="block"; $("previewText").style.display="none"; $("removeImageBtn").classList.remove("d-none"); }; reader.readAsDataURL(file);
});
$("removeImageBtn").onclick = () => { selectedImage=""; $("imageInput").value=""; $("imagePreview").style.display="none"; $("previewText").style.display="block"; $("removeImageBtn").classList.add("d-none"); };
$("cancelEditBtn").onclick = resetForm;
["searchInput","filterCategory","filterStatus","filterRisk"].forEach(id => $(id).addEventListener("input", render));
$("clearHistoryBtn").onclick = () => { history=[]; saveHistory(); render(); showToast("Geçmiş temizlendi."); };
$("addCategoryBtn").onclick = () => { const c=$("newCategory").value.trim(); if(!c) return; if(categories.includes(c)) return showToast("Bu kategori zaten var.", "error"); categories.push(c); saveCategories(); $("newCategory").value=""; render(); showToast("Kategori eklendi."); };
window.editProduct = (id) => {
  const p = products.find(x=>x.id===id); if(!p) return;
  $("editId").value=p.id; $("productName").value=p.name; $("category").value=p.category; $("stock").value=p.stock; $("critical").value=p.critical; $("status").value=p.status; $("productPrice").value=Number(p.price || 0); selectedImage=p.image||"";
  $("formTitle").textContent="Ürün Düzenle"; $("cancelEditBtn").classList.remove("d-none");
  if(selectedImage){ $("imagePreview").src=selectedImage; $("imagePreview").style.display="block"; $("previewText").style.display="none"; $("removeImageBtn").classList.remove("d-none"); }
  scrollTo({top:0,behavior:"smooth"});
};
window.deleteProduct = (id) => { const p=products.find(x=>x.id===id); if(!p || !confirm(`${p.name} silinsin mi?`)) return; products=products.filter(x=>x.id!==id); addHistory(`${p.name} ürünü silindi.`, "silme"); save(); render(); showToast("Ürün silindi."); };
window.showDetail = (id) => {
  const p=products.find(x=>x.id===id); if(!p) return; const r=riskInfo(p);
  const img = p.image ? `<img src="${p.image}" class="detail-img">` : `<div class="detail-img placeholder-big">📦</div>`;
  $("detailModalBody").innerHTML = `<div class="row g-3"><div class="col-md-4">${img}</div><div class="col-md-8"><h2>${p.name}</h2><p><span class="badge ${r.cls}">${r.badge}</span> ${r.text}</p><div class="row"><div class="col-6"><b>Kategori:</b> ${p.category}</div><div class="col-6"><b>Durum:</b> ${p.status}</div><div class="col-6"><b>Stok:</b> ${p.stock}</div><div class="col-6"><b>Kritik Eşik:</b> ${p.critical}</div><div class="col-6"><b>Fiyat:</b> ${formatMoney(p.price)}</div><div class="col-6"><b>Toplam Değer:</b> ${formatMoney(stockValue(p))}</div><div class="col-12 mt-2"><b>Oluşturma:</b> ${p.createdAt}<br><b>Güncelleme:</b> ${p.updatedAt}</div></div></div></div><hr><h3>Ürün Hareketleri</h3>${(p.movements||[]).slice().reverse().map(m=>`<div class="list-group-item"><b>${m.type || "Hareket"}</b>: ${m.change>0?"+":""}${m.change} <span class="text-secondary">${m.date}</span><br><small>${m.note || ""}</small></div>`).join("") || "Hareket yok."}`;
  new bootstrap.Modal($("detailModal")).show();
};
function downloadFile(filename, content, type){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([content],{type})); a.download=filename; a.click(); URL.revokeObjectURL(a.href); }
$("exportJsonBtn").onclick = () => downloadFile("stok-verileri.json", JSON.stringify({products,history,categories,exportDate:today()}, null, 2), "application/json");
$("importJsonBtn").onclick = () => $("jsonImportInput").click();
$("jsonImportInput").onchange = e => { const file=e.target.files[0]; if(!file) return; const reader=new FileReader(); reader.onload=()=>{ try{ const data=JSON.parse(reader.result); if(!Array.isArray(data.products)) throw new Error(); products=data.products; history=Array.isArray(data.history)?data.history:history; categories=Array.isArray(data.categories)?data.categories:categories; save(); saveHistory(); saveCategories(); render(); showToast("JSON verileri içe aktarıldı."); }catch{ showToast("Geçersiz JSON dosyası.", "error"); } }; reader.readAsText(file); };
$("exportCsvBtn").onclick = () => { const rows=[["Ürün","Kategori","Stok","Kritik Eşik","Fiyat","Toplam Değer","Durum","Risk","Oluşturma","Güncelleme"],...products.map(p=>[p.name,p.category,p.stock,p.critical,p.price,stockValue(p),p.status,riskInfo(p).badge,p.createdAt,p.updatedAt])]; downloadFile("stok-raporu.csv", rows.map(r=>r.map(x=>`"${String(x).replaceAll('"','""')}"`).join(";")).join("\n"), "text/csv;charset=utf-8"); };
$("printBtn").onclick = () => window.print();
$("loginForm").onsubmit = e => { e.preventDefault(); const u=$("username").value, p=$("password").value; if((u==="admin"&&p==="1234")||(u==="personel"&&p==="1234")){ currentRole = u==="admin" ? "admin" : "personel"; localStorage.setItem("loggedIn","1"); localStorage.setItem(LS_ROLE,currentRole); showApp(); showToast("Giriş başarılı."); } else $("loginError").classList.remove("d-none"); };
$("logoutBtn").onclick = () => {localStorage.removeItem("loggedIn"); location.reload();};
function applyRole(){ $("roleBadge").textContent = currentRole === "admin" ? "Admin" : "Personel / Görüntüleme"; document.querySelectorAll(".admin-only").forEach(el=>el.classList.toggle("d-none", currentRole !== "admin")); }
function showApp(){ $("loginPage").classList.add("d-none"); $("appPage").classList.remove("d-none"); render(); }
$("themeBtn").onclick = () => { const html=document.documentElement; const dark=html.getAttribute("data-bs-theme")==="dark"; html.setAttribute("data-bs-theme", dark?"light":"dark"); document.body.classList.toggle("light-mode-bg", dark); $("themeBtn").textContent = dark ? "☀️" : "🌙"; };
$("seedBtn").onclick = () => { products = demoProducts(); history=[]; addHistory("Demo veriler yüklendi."); save(); resetForm(); render(); showToast("Demo veriler yüklendi."); };
function demoProducts(){ const now = today(); return [
  {id:crypto.randomUUID(),name:"Kablosuz Mouse",category:"Elektronik",stock:8,critical:10,price:349.90,status:"Aktif",image:"",createdAt:now,updatedAt:now,movements:[{change:20,type:"Başlangıç",date:now},{change:-4,type:"Çıkış",date:now},{change:-5,type:"Çıkış",date:now},{change:-3,type:"Çıkış",date:now}]},
  {id:crypto.randomUUID(),name:"A4 Fotokopi Kağıdı",category:"Kırtasiye",stock:42,critical:15,price:129.50,status:"Aktif",image:"",createdAt:now,updatedAt:now,movements:[{change:42,type:"Başlangıç",date:now}]},
  {id:crypto.randomUUID(),name:"Filtre Kahve",category:"Gıda",stock:13,critical:10,price:219.00,status:"Tedarik Bekliyor",image:"",createdAt:now,updatedAt:now,movements:[{change:30,type:"Başlangıç",date:now},{change:-7,type:"Çıkış",date:now},{change:-5,type:"Çıkış",date:now},{change:-5,type:"Çıkış",date:now}]},
  {id:crypto.randomUUID(),name:"Dezenfektan",category:"Temizlik",stock:5,critical:12,price:84.90,status:"Aktif",image:"",createdAt:now,updatedAt:now,movements:[{change:18,type:"Başlangıç",date:now},{change:-13,type:"Fire/Kayıp",date:now}]}
]; }
if(localStorage.getItem("loggedIn")==="1") showApp();
if(products.length===0){ products=demoProducts(); save(); }
render();
