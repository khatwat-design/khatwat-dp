const form = document.getElementById("login-form");
const statusEl = document.getElementById("login-status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusEl.textContent = "";
  const formData = new FormData(form);
  const payload = { password: formData.get("password") };
  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        throw new Error("كلمة المرور غير صحيحة");
      }
      throw new Error(data.error || "تعذر تسجيل الدخول");
    }
    localStorage.setItem("khtwat_admin_token", data.token);
    window.location.href = "/admin/index.html";
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.style.color = "#b91c1c";
  }
});
