(function () {
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  const STORAGE_KEY = "khutawat_lead_v1";
  const PACKAGE_STORAGE_KEY = "khutawat_package_v1";
  const SHEETS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyj4gkziyHtFiuz2opy2WHsf-gATaTLyQHNvjq1CvF7j5PQFLLx_bzxRD9jl0zbhcwM/exec";
  const TELEGRAM_NOTIFY_ENDPOINT = "/notify";

  function trackPixel(eventName, params) {
    if (typeof window.fbq !== "function") return;
    try {
      if (params && typeof params === "object") {
        window.fbq("track", eventName, params);
      } else {
        window.fbq("track", eventName);
      }
    } catch {
      // Ignore pixel errors to avoid breaking UX
    }
  }

  function getPathName() {
    return String(window.location.pathname || "").toLowerCase();
  }

  function isIndexPage() {
    const path = getPathName();
    return path.endsWith("/") || path.endsWith("/index.html") || path === "index.html";
  }

  function isPage(fileName) {
    return getPathName().endsWith(`/${fileName.toLowerCase()}`);
  }

  function hasEndpoint() {
    return typeof SHEETS_WEB_APP_URL === "string" && SHEETS_WEB_APP_URL.trim() !== "";
  }

  const planRouting = {
    "الملابس والأناقة": {
      "ملابس رجالي": {
        name: "خطة ملابس رجالي",
        url: "https://docs.google.com/spreadsheets/d/1k22yqdNZtByuVHAGmLiFl69TjgOqQpk6NTt6MDBGZ1E/edit?usp=sharing",
      },
      "ملابس نسائية": {
        name: "خطة ملابس نسائية",
        url: "https://docs.google.com/spreadsheets/d/1pLNw3_QGeHcV1-UJ94_y72OpXkYkivMEznu53XaAp8U/edit?usp=sharing",
      },
      أحذية: {
        name: "خطة أحذية",
        url: "https://docs.google.com/spreadsheets/d/17bk2Sg1flk4KnhJcoVkrI1CRr577mIR_nUeWIGai0CM/edit?usp=sharing",
      },
      العطور: {
        name: "خطة العطور",
        url: "https://docs.google.com/spreadsheets/d/1TRfF7-9idczlkbIUEylwjlldmU-CDVs21086QhN4TiU/edit?usp=sharing",
      },
    },
    "التقنية والإلكترونيات": {
      "الإلكترونيات والهواتف": {
        name: "خطة الإلكترونيات والهواتف",
        url: "https://docs.google.com/spreadsheets/d/1DvGP4EHNq4Fbv2NYec-Ct-Iy5hIX6o4TpypC55-0UWo/edit?usp=drivesdk",
      },
      "إكسسوارات هواتف": {
        name: "خطة إكسسوارات هواتف",
        url: "https://docs.google.com/spreadsheets/d/1xHfL-Jx9PgcYhj1EPOw5DDsBEqsZ2usE0OZrXtK87X0/edit?usp=drivesdk",
      },
      "إكسسوارات جيمنج (الألعاب)": {
        name: "خطة إكسسوارات جيمنج (الألعاب)",
        url: "https://docs.google.com/spreadsheets/d/1pSKOZ9BpECieX4DT3Q4IKsWune7_pgQB3ruOI2BSerU/edit?usp=drivesdk",
      },
    },
    "الصحة واللياقة والعناية": {
      "التدريب واللياقة البدنية": {
        name: "خطة التدريب واللياقة البدنية",
        url: "https://docs.google.com/spreadsheets/d/1OOu4HNpgFtVabJl5WOrr08vkXWkzd5OwfCi5gjrlb2g/edit?usp=sharing",
      },
      "المكملات الغذائية": {
        name: "خطة المكملات الغذائية",
        url: "https://docs.google.com/spreadsheets/d/1CUnczC2ZzotEQcDW9SPSmXCjev-WKyKH0jAC12fr7CU/edit?gid=264976205#gid=264976205",
      },
      "منتجات العناية بالبشرة": {
        name: "خطة منتجات العناية بالبشرة",
        url: "https://docs.google.com/spreadsheets/d/11r4OIB9sWs2h_ryVmdxbfLB0lyaxjbGkXLlLM_NFMWs/edit?usp=drivesdk",
      },
    },
    "الأطعمة والمشروبات": {
      المطاعم: {
        name: "خطة المطاعم",
        url: "https://docs.google.com/spreadsheets/d/1d7v9V50MnjCimiU10NnqOJMbs9B0i7GFNWA6XqGZsgQ/edit?usp=sharing",
      },
      "الكافيهات (القهوة المختصة)": {
        name: "خطة الكافيهات (القهوة المختصة)",
        url: "https://docs.google.com/spreadsheets/d/1s9T46JXS6VLjnGFf3lpqQ9gkjzEYsMDg0QHNJl49zjY/edit?gid=264976205#gid=264976205",
      },
      الحلويات: {
        name: "خطة الحلويات",
        url: "https://docs.google.com/spreadsheets/d/1bwKSlgUHvLUyewZkk8o3uTWMge6j3xuXBbhX5QcwgdQ/edit?usp=sharing",
      },
    },
  };

  const specialtyMap = {
    "الملابس والأناقة": ["ملابس رجالي", "ملابس نسائية", "أحذية", "العطور"],
    "التقنية والإلكترونيات": ["الإلكترونيات والهواتف", "إكسسوارات هواتف", "إكسسوارات جيمنج (الألعاب)"],
    "الصحة واللياقة والعناية": ["التدريب واللياقة البدنية", "المكملات الغذائية", "منتجات العناية بالبشرة"],
    "الأطعمة والمشروبات": ["المطاعم", "الكافيهات (القهوة المختصة)", "الحلويات"],
  };

  function qs(id) {
    return document.getElementById(id);
  }

  function setStatus(el, msg, kind) {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("success", "error");
    if (kind) el.classList.add(kind);
  }

  function saveLead(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function savePackageSelection(pkg) {
    localStorage.setItem(PACKAGE_STORAGE_KEY, JSON.stringify(pkg));
  }

  function loadPackageSelection() {
    const raw = localStorage.getItem(PACKAGE_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function generateOrderId() {
    const stamp = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 6);
    return `ORD-${stamp}-${rand}`.toUpperCase();
  }

  function loadLead() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function formatCurrency(amount) {
    if (amount === null || amount === undefined || amount === "") return "—";
    const num = Number(String(amount).replace(/[^0-9]/g, ""));
    if (!Number.isFinite(num)) return String(amount);
    return `${num.toLocaleString("en-US")} دينار`;
  }

  async function postToSheet(payload) {
    if (!hasEndpoint()) return;
    const res = await fetch(SHEETS_WEB_APP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok && res.type !== "opaque") {
      throw new Error("Lead submission failed");
    }
  }

  async function sendLeadToServer(data) {
    if (!hasEndpoint()) return;
    await postToSheet({ action: "lead", data });
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const parts = result.split(",");
        const meta = parts[0] || "";
        const base64 = parts[1] || "";
        const mimeMatch = meta.match(/data:(.*);base64/);
        resolve({
          base64,
          mime: mimeMatch ? mimeMatch[1] : file.type || "application/octet-stream",
        });
      };
      reader.onerror = () => reject(reader.error || new Error("File read failed"));
      reader.readAsDataURL(file);
    });
  }

  async function sendProofToServer(file, lead, encoded) {
    if (!hasEndpoint()) return;
    await postToSheet({
      action: "payment_proof",
      data: {
        lead: lead || {},
        fileName: file.name,
        fileType: encoded.mime,
        fileBase64: encoded.base64,
      },
    });
  }

  async function notifyTelegram(type, data) {
    try {
      await fetch(TELEGRAM_NOTIFY_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ type, data }),
      });
    } catch {
      // Non-blocking: ignore notification failures
    }
  }

  function clearErrors(form) {
    if (!form) return;
    const hints = form.querySelectorAll("[data-error-for]");
    hints.forEach((h) => (h.textContent = ""));
  }

  function setFieldError(form, fieldName, message) {
    const hint = form.querySelector(`[data-error-for="${fieldName}"]`);
    if (hint) hint.textContent = message;
  }

  // Mobile optimizations
  function initMobileOptimizations() {
    // Detect mobile device
    const isMobile = window.innerWidth <= 767;
    
    if (isMobile) {
      // Add touch-friendly interactions
      document.body.classList.add('mobile-device');
      
      // Optimize images for mobile
      const images = document.querySelectorAll('img');
      images.forEach(img => {
        if (!img.hasAttribute('loading')) {
          img.setAttribute('loading', 'lazy');
        }
      });
      
      // Add smooth scrolling for mobile
      document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
          e.preventDefault();
          const target = document.querySelector(this.getAttribute('href'));
          if (target) {
            target.scrollIntoView({
              behavior: 'smooth',
              block: 'start'
            });
          }
        });
      });
      
      // Handle viewport height changes on mobile (especially iOS)
      function setViewportHeight() {
        const vh = window.innerHeight * 0.01;
        document.documentElement.style.setProperty('--vh', `${vh}px`);
      }
      
      setViewportHeight();
      window.addEventListener('resize', setViewportHeight);
      window.addEventListener('orientationchange', setViewportHeight);
      
      // Prevent double-tap zoom on buttons
      const buttons = document.querySelectorAll('.btn, button, input[type="submit"]');
      buttons.forEach(button => {
        button.addEventListener('touchend', function(e) {
          e.preventDefault();
          this.click();
        });
      });
      
      // Optimize form inputs for mobile
      const inputs = document.querySelectorAll('input, textarea, select');
      inputs.forEach(input => {
        // Add autocomplete attributes
        if (input.type === 'email') {
          input.setAttribute('autocomplete', 'email');
        } else if (input.type === 'tel') {
          input.setAttribute('autocomplete', 'tel');
        } else if (input.type === 'text' && input.name?.toLowerCase().includes('name')) {
          input.setAttribute('autocomplete', 'name');
        }
        
        // Add inputmode for better mobile keyboards
        if (input.type === 'email') {
          input.setAttribute('inputmode', 'email');
        } else if (input.type === 'tel') {
          input.setAttribute('inputmode', 'tel');
        } else if (input.name?.toLowerCase().includes('phone') || input.name?.toLowerCase().includes('mobile')) {
          input.setAttribute('inputmode', 'tel');
        }
      });
      
      // Add swipe gestures for carousel/slider (if any)
      initSwipeGestures();
    }
  }
  
  function initSwipeGestures() {
    const carousels = document.querySelectorAll('.carousel, .slider, [data-carousel]');
    carousels.forEach(carousel => {
      let startX = 0;
      let startY = 0;
      let currentX = 0;
      let currentY = 0;
      
      carousel.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      });
      
      carousel.addEventListener('touchmove', (e) => {
        currentX = e.touches[0].clientX;
        currentY = e.touches[0].clientY;
      });
      
      carousel.addEventListener('touchend', (e) => {
        const diffX = startX - currentX;
        const diffY = startY - currentY;
        
        // Check if it's a horizontal swipe
        if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 50) {
          if (diffX > 0) {
            // Swipe left - next slide
            carousel.dispatchEvent(new CustomEvent('swipeLeft'));
          } else {
            // Swipe right - previous slide
            carousel.dispatchEvent(new CustomEvent('swipeRight'));
          }
        }
      });
    });
  }
  
  // Performance optimizations for mobile
  function initPerformanceOptimizations() {
    // Reduce motion for users who prefer it
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.body.classList.add('reduce-motion');
    }
    
    // Optimize animations for mobile
    const isMobile = window.innerWidth <= 767;
    if (isMobile) {
      // Disable parallax effects on mobile
      document.querySelectorAll('[data-parallax]').forEach(el => {
        el.style.transform = 'none';
      });
      
      // Reduce animation complexity
      const style = document.createElement('style');
      style.textContent = `
        .mobile-device * {
          animation-duration: 0.2s !important;
          transition-duration: 0.2s !important;
        }
        
        .mobile-device .hero-title,
        .mobile-device .features-title,
        .mobile-device .plan-details-title,
        .mobile-device .faq-title {
          animation: none !important;
        }
      `;
      document.head.appendChild(style);
    }
  }

  function initFormPage() {
    const form = qs("leadForm");
    if (!form) return;

    const primary = qs("primary");
    const secondary = qs("secondary");
    const status = qs("formStatus");
    const packageChoice = qs("packageChoice");
    const countryCode = qs("countryCode");
    const phoneInput = qs("phone");

    Object.keys(specialtyMap).forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      primary.appendChild(opt);
    });

    primary.addEventListener("change", () => {
      const value = primary.value;
      secondary.innerHTML = "";

      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = value ? "اختر التخصص الفرعي" : "اختر أولاً التخصص الرئيسي";
      placeholder.disabled = true;
      placeholder.selected = true;
      secondary.appendChild(placeholder);

      const list = specialtyMap[value] || [];
      list.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s;
        secondary.appendChild(opt);
      });

      secondary.disabled = list.length === 0;
    });

    const existing = loadLead();
    if (existing) {
      const fullName = qs("fullName");
      const email = qs("email");
      const phone = qs("phone");
      const about = qs("about");
      if (fullName && existing.fullName) fullName.value = existing.fullName;
      if (email && existing.email) email.value = existing.email;
      if (phone && existing.phoneLocal) phone.value = existing.phoneLocal;
      if (about && existing.about) about.value = existing.about;

      if (primary && existing.primary) {
        primary.value = existing.primary;
        primary.dispatchEvent(new Event("change"));
      }
      if (secondary && existing.secondary) secondary.value = existing.secondary;
    }

    const packageOptions = [
      { id: "3m", name: "باقة 3 أشهر", price: "66000" },
      { id: "6m", name: "باقة 6 أشهر (عرض خاص)", price: "66000", originalPrice: "119000" },
      { id: "12m", name: "باقة سنة", price: "220000" },
    ];

    if (packageChoice) {
      const stored = loadPackageSelection();
      packageOptions.forEach((pkg) => {
        const opt = document.createElement("option");
        opt.value = pkg.id;
        const priceText = pkg.originalPrice
          ? `${formatCurrency(pkg.price)} بدل ${formatCurrency(pkg.originalPrice)}`
          : formatCurrency(pkg.price);
        opt.textContent = `${pkg.name} — ${priceText}`;
        packageChoice.appendChild(opt);
      });
      if (stored && stored.id) packageChoice.value = stored.id;
    }

    if (packageChoice) {
      packageChoice.addEventListener("change", () => {
        const selected = packageOptions.find((p) => p.id === packageChoice.value);
        if (selected) {
          savePackageSelection(selected);
        }
      });
    }

    if (phoneInput) {
      phoneInput.addEventListener("input", () => {
        phoneInput.value = String(phoneInput.value || "").replace(/[^0-9]/g, "");
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors(form);
      setStatus(status, "", null);

      const existingLead = loadLead();
      const orderId = existingLead?.orderId || generateOrderId();
      const primaryValue = String(qs("primary")?.value || "").trim();
      const secondaryValue = String(qs("secondary")?.value || "").trim();
      const planInfo =
        (planRouting[primaryValue] && planRouting[primaryValue][secondaryValue]) || null;
      const selectedPackage = loadPackageSelection();
      const rawPhone = String(qs("phone")?.value || "").trim();
      const digitsOnly = rawPhone.replace(/[^0-9]/g, "");
      const normalizedPhone = digitsOnly.startsWith("0") ? digitsOnly.slice(1) : digitsOnly;
      const code = String(countryCode?.value || "+964");
      const data = {
        orderId,
        fullName: String(qs("fullName")?.value || "").trim(),
        email: String(qs("email")?.value || "").trim(),
        phone: normalizedPhone ? `${code}${normalizedPhone}` : "",
        phoneLocal: normalizedPhone,
        countryCode: code,
        planName: planInfo?.name || "غير محدد",
        planUrl: planInfo?.url || "",
        primary: primaryValue,
        secondary: secondaryValue,
        packageName: selectedPackage?.name || "",
        packagePrice: selectedPackage?.price || "",
        packageOriginalPrice: selectedPackage?.originalPrice || "",
        about: String(qs("about")?.value || "").trim(),
        terms: Boolean(qs("terms")?.checked),
        createdAt: new Date().toISOString(),
      };

      let ok = true;
      if (!data.fullName) {
        ok = false;
        setFieldError(form, "fullName", "الاسم مطلوب.");
      }

      if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        ok = false;
        setFieldError(form, "email", "اكتب بريد إلكتروني صحيح.");
      }

      if (!data.packageName) {
        ok = false;
        setFieldError(form, "packageChoice", "اختر الباقة المطلوبة.");
      }

      if (!normalizedPhone) {
        ok = false;
        setFieldError(form, "phone", "اكتب رقم هاتف صحيح.");
      } else if (code === "+964") {
        if (normalizedPhone.length !== 10 || !normalizedPhone.startsWith("7")) {
          ok = false;
          setFieldError(form, "phone", "اكتب رقم عراقي صحيح بدون 0 (يبدأ بـ 7 ويتكون من 10 أرقام).");
        }
      }

      if (!data.primary) {
        ok = false;
        setFieldError(form, "primary", "اختر التخصص الرئيسي.");
      }

      if (!data.secondary) {
        ok = false;
        setFieldError(form, "secondary", "اختر التخصص الفرعي.");
      }

      if (data.primary && data.secondary && !planInfo) {
        ok = false;
        setFieldError(form, "secondary", "لا توجد خطة لهذا التخصص.");
      }

      if (!data.terms) {
        ok = false;
        setFieldError(form, "terms", "يلزم الموافقة للمتابعة.");
      }

      if (!ok) {
        setStatus(status, "راجع الحقول المطلوبة ثم حاول مرة أخرى.", "error");
        return;
      }

      setStatus(status, "جاري إرسال البيانات...", null);

      try {
        await sendLeadToServer(data);
        await new Promise((r) => setTimeout(r, 450));
        saveLead(data);
        notifyTelegram("lead", data);
        trackPixel("Lead", {
          content_name: data.packageName || "خطة محتوى",
          value: Number(data.packagePrice) || undefined,
          currency: "IQD",
        });
        setStatus(status, "تم حفظ البيانات. سيتم تحويلك إلى الدفع...", "success");
        setTimeout(() => {
          window.location.href = "payment.html";
        }, 450);
      } catch {
        setStatus(status, "حدث خطأ أثناء الإرسال. حاول مرة أخرى.", "error");
      }
    });
  }

  function initPaymentPage() {
    const proofForm = qs("paymentProofForm");
    if (!proofForm) return;

    const proofFile = qs("proofFile");
    const preview = qs("proofPreview");
    const submitBtn = qs("submitProofBtn");
    const status = qs("paymentStatus");

    const lead = loadLead();
    if (!lead || !lead.fullName || !lead.email) {
      setStatus(status, "لا توجد بيانات طلب. سيتم تحويلك إلى صفحة النموذج...", "error");
      setTimeout(() => {
        window.location.href = "form.html";
      }, 700);
      return;
    }

    const sumName = qs("sumName");
    const sumEmail = qs("sumEmail");
    const sumSpec = qs("sumSpec");
    const sumPhone = qs("sumPhone");
    const sumPackage = qs("sumPackage");
    const sumPrice = qs("sumPrice");

    if (sumName) sumName.textContent = lead.fullName;
    if (sumEmail) sumEmail.textContent = lead.email;
    if (sumSpec) sumSpec.textContent = `${lead.primary} / ${lead.secondary}`;
    if (sumPhone) sumPhone.textContent = lead.phone || "—";
    if (sumPackage) sumPackage.textContent = lead.packageName || "غير محدد";
    if (sumPrice) {
      if (lead.packagePrice && lead.packageOriginalPrice) {
        sumPrice.textContent = `${formatCurrency(lead.packagePrice)} بدل ${formatCurrency(lead.packageOriginalPrice)}`;
      } else if (lead.packagePrice) {
        sumPrice.textContent = formatCurrency(lead.packagePrice);
      } else {
        sumPrice.textContent = "—";
      }
    }

    function setBusy(isBusy) {
      if (submitBtn) submitBtn.disabled = isBusy;
      if (submitBtn) submitBtn.textContent = isBusy ? "جاري إرسال الإثبات..." : "إرسال إثبات التحويل";
      if (proofFile) proofFile.disabled = isBusy;
    }

    function showPreview(file) {
      if (!preview) return;
      if (!file) {
        preview.hidden = true;
        preview.innerHTML = "";
        return;
      }
      const url = URL.createObjectURL(file);
      preview.hidden = false;
      preview.innerHTML = `<img src="${url}" alt="معاينة إثبات التحويل" />`;
    }

    if (proofFile) {
      proofFile.addEventListener("change", () => {
        const file = proofFile.files && proofFile.files[0];
        showPreview(file || null);
      });
    }

    proofForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setStatus(status, "", null);

      const hint = proofForm.querySelector('[data-error-for="proofFile"]');
      if (hint) hint.textContent = "";

      const file = proofFile && proofFile.files && proofFile.files[0];
      if (!file) {
        if (hint) hint.textContent = "ارفع صورة إثبات التحويل للمتابعة.";
        setStatus(status, "الرجاء رفع صورة الإثبات ثم الإرسال.", "error");
        return;
      }

      if (!String(file.type || "").startsWith("image/")) {
        if (hint) hint.textContent = "الملف يجب أن يكون صورة.";
        setStatus(status, "الملف المرفوع ليس صورة. حاول مرة أخرى.", "error");
        return;
      }

      setBusy(true);
      setStatus(status, "تم استلام الإثبات. جاري الإرسال للمراجعة...", null);

      try {
        const encoded = await readFileAsBase64(file);
        await sendProofToServer(file, lead, encoded);
        await new Promise((r) => setTimeout(r, 650));
        const stored = loadLead() || {};
        stored.paymentStatus = "pending_review";
        stored.proofSubmittedAt = new Date().toISOString();
        stored.proofFileName = file.name;
        saveLead(stored);
        notifyTelegram("payment_proof", {
          lead: stored,
          fileName: file.name,
          fileType: encoded.mime,
          fileBase64: encoded.base64,
        });
        trackPixel("AddPaymentInfo", {
          content_name: stored.packageName || "خطة محتوى",
          value: Number(stored.packagePrice) || undefined,
          currency: "IQD",
        });
        setStatus(status, "تم إرسال إثبات التحويل بنجاح. يتم تحويلك الآن...", "success");
        setTimeout(() => {
          window.location.href = "thank-you.html";
        }, 650);
      } catch {
        setBusy(false);
        setStatus(status, "حدث خطأ أثناء الإرسال. حاول مرة أخرى.", "error");
      }
    });
  }

  function initThankYouTracking() {
    if (!isPage("thank-you.html")) return;
    const stored = loadLead() || {};
    trackPixel("Purchase", {
      content_name: stored.packageName || "خطة محتوى",
      value: Number(stored.packagePrice) || undefined,
      currency: "IQD",
    });
  }

  function safeInit(fn) {
    try {
      fn();
    } catch {
      // Prevent one feature failure from breaking the rest.
    }
  }

  // Initialize all mobile optimizations
  safeInit(initMobileOptimizations);
  safeInit(initPerformanceOptimizations);
  
  // Initialize existing functionality
  safeInit(initFormPage);
  safeInit(initPaymentPage);
  safeInit(initPricingSelection);
  safeInit(initThankYouTracking);
  
  // Image loading optimizations
  safeInit(initImageOptimizations);
  
  // Image loading optimization function
  function initImageOptimizations() {
    // Add loaded class to images when they load
    const images = document.querySelectorAll('img');
    images.forEach(img => {
      // Add loading attribute if not present
      if (!img.hasAttribute('loading')) {
        img.setAttribute('loading', 'lazy');
      }
      
      // Handle image load
      if (img.complete) {
        img.classList.add('loaded');
      } else {
        img.addEventListener('load', () => {
          img.classList.add('loaded');
        });
        
        img.addEventListener('error', () => {
          img.classList.add('error');
          img.alt = 'صورة غير متوفرة';
        });
      }
    });
    
    // Add zoom functionality to images
    const zoomableImages = document.querySelectorAll('.zoomable, img');
    zoomableImages.forEach(img => {
      img.classList.add('zoomable');
      
      // Add touch events for zoom
      let startX, startY, scale = 1;
      
      img.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          e.preventDefault();
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
        }
      });
      
      img.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2) {
          e.preventDefault();
          const currentX = e.touches[0].clientX;
          const currentY = e.touches[0].clientY;
          const distance = Math.sqrt(
            Math.pow(currentX - startX, 2) + Math.pow(currentY - startY, 2)
          );
          
          if (distance > 50) {
            img.style.transform = scale === 1 ? 'scale(2)' : 'scale(1)';
            scale = scale === 1 ? 2 : 1;
          }
        }
      });
    });
    
    // Optimize image containers
    const imageContainers = document.querySelectorAll('.img-container');
    imageContainers.forEach(container => {
      const img = container.querySelector('img');
      if (img) {
        // Set aspect ratio
        const aspectRatio = img.naturalWidth / img.naturalHeight;
        container.style.aspectRatio = aspectRatio || '16/9';
      }
    });
    
    // Responsive image sizing based on viewport
    function optimizeImageSizes() {
      const viewportWidth = window.innerWidth;
      const images = document.querySelectorAll('img');
      
      images.forEach(img => {
        // Skip if image is in a container that handles sizing
        if (img.closest('.img-container')) return;
        
        // Adjust image size based on viewport
        if (viewportWidth <= 380) {
          img.style.maxWidth = '260px';
        } else if (viewportWidth <= 480) {
          img.style.maxWidth = '300px';
        } else if (viewportWidth <= 767) {
          img.style.maxWidth = '340px';
        }
      });
    }
    
    // Run on load and resize
    optimizeImageSizes();
    window.addEventListener('resize', optimizeImageSizes);
    
    // Add intersection observer for lazy loading animation
    if ('IntersectionObserver' in window) {
      const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target;
            img.classList.add('in-viewport');
            imageObserver.unobserve(img);
          }
        });
      }, {
        rootMargin: '50px'
      });
      
      images.forEach(img => {
        imageObserver.observe(img);
      });
    }
  }

  function initPricingSelection() {
    const buttons = document.querySelectorAll("[data-package]");
    if (!buttons.length) return;

    if (isIndexPage()) {
      trackPixel("ViewContent", {
        content_name: "Landing Page",
      });
    }

    const stored = loadPackageSelection();
    if (stored) {
      buttons.forEach((btn) => {
        const card = btn.closest(".pricing-tier");
        if (btn.dataset.packageId === stored.id && card) {
          card.classList.add("selected");
          btn.textContent = "الباقة المحددة";
        }
      });
    }

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".pricing-tier");
        const pkg = {
          id: btn.dataset.packageId || "",
          name: btn.dataset.packageName || "",
          price: btn.dataset.packagePrice || "",
          originalPrice: btn.dataset.packageOriginalPrice || "",
        };
        savePackageSelection(pkg);
        trackPixel("InitiateCheckout", {
          content_name: pkg.name || "باقة",
          value: Number(pkg.price) || undefined,
          currency: "IQD",
        });

        buttons.forEach((other) => {
          const otherCard = other.closest(".pricing-tier");
          if (otherCard) otherCard.classList.remove("selected");
          other.textContent = "اختيار الباقة";
        });

        if (card) card.classList.add("selected");
        btn.textContent = "الباقة المحددة";

        if (window.location.pathname.endsWith("index.html") || window.location.pathname.endsWith("/")) {
          setTimeout(() => {
            window.location.href = "form.html";
          }, 150);
        }
      });
    });
  }
})();
