# APEX RACING — نسخه اولیه قابل اجرا

یک بازی مسابقه‌ای سه‌بعدی تحت وب با پنج خودرو، پنج محیط، مسابقه آفلاین با هوش مصنوعی و لابی آنلاین مبتنی بر Socket.IO.

## اجرای محلی

پیش‌نیاز: Node.js نسخه ۱۸ یا بالاتر.

```bash
npm install
npm start
```

سپس آدرس `http://localhost:3000` را در مرورگر دسکتاپ باز کنید. برای بارگذاری کتابخانه Three.js و فونت‌ها، اتصال اینترنت لازم است.

## انتشار روی Render

1. پوشه پروژه را در یک مخزن GitHub قرار دهید.
2. در Render گزینه **New → Web Service** را انتخاب و مخزن GitHub را متصل کنید.
3. فایل `render.yaml` تنظیمات را مشخص می‌کند. در صورت تنظیم دستی:
   - Build Command: `npm install`
   - Start Command: `npm start`
4. پس از Deploy، آدرس Render را باز کنید. سرور Node هم فایل‌های بازی و هم سرور آنلاین Socket.IO را میزبانی می‌کند.

## نکته مهم درباره GitHub Pages

GitHub برای نگهداری سورس پروژه است. GitHub Pages فقط می‌تواند نسخه استاتیک فرانت‌اند را میزبانی کند و امکان اجرای سرور Node/Socket.IO را ندارد. بنابراین حالت آفلاین را می‌توان به‌صورت استاتیک منتشر کرد، اما برای ساخت اتاق و مسابقه آنلاین واقعی باید کل پروژه روی Render یا یک میزبان Node اجرا شود.

## کنترل‌ها

- `W` یا `↑`: گاز
- `S` یا `↓`: ترمز / دنده عقب
- `A` یا `←`: فرمان چپ
- `D` یا `→`: فرمان راست
- `Space`: ترمز دستی / دریفت
- `R`: بازنشانی موقعیت ماشین

## امکانات نسخه اول

- گاراژ سه‌بعدی و انتخاب ۵ خودرو
- شخصی‌سازی رنگ، رینگ، آپشن‌های ظاهری و ارتقای فنی نمایشی
- پنج نقشه قابل انتخاب در مسابقه آفلاین و آنلاین
- تنظیم تعداد ربات‌ها و درجه سختی
- ساخت اتاق، ورود با کد، نمایش بازیکنان و نام کاربری در لابی
- انتخاب نقشه و افزودن ربات توسط میزبان
- ارسال موقعیت بازیکنان آنلاین به‌صورت زنده با Socket.IO
- نورپردازی، سایه نرم، مه، تکسچرهای نویز/نرمال/roughness، Fresnel rim، جلوه آب، bloom و ACES tone mapping

## محدوده فنی نسخه اولیه

این یک Prototype قابل بازی است. رانندگی آرکید، ربات‌های مسیرمحور، تایمر دور، لابی آنلاین و همگام‌سازی موقعیت بازیکنان پیاده‌سازی شده‌اند. برای حفظ کارایی مرورگر، برخی جلوه‌های سنگین مانند subsurface scattering فیزیکی کامل و planar reflection واقعی آب در این نسخه به‌صورت تقریبی اجرا شده‌اند و می‌توانند در مرحله بعد ارتقا پیدا کنند.

## Patch 1.0.1 — Fix buttons and 3D car loading

- Added a browser import map for the bare `three` module specifier used by Three.js post-processing addons. Without it, the browser rejected the module graph before `main.js` could run, which disabled all UI interactions and prevented the 3D car from rendering.
- Corrected world cleanup to detach scene objects through Three.js APIs before disposing resources.
- Added a proper race countdown gate so driving input begins after the countdown.

After replacing the files in your GitHub repository, redeploy the Render Web Service. For a cached browser build, do a hard refresh (`Ctrl + Shift + R`).


## v1.2.0 — DESERT OVERDRIVE visual upgrade

- Default featured environment is now REDLINE DESERT: a long open desert highway with sweeping bends, wide shoulders, lane markings, roadside reflectors, mesas, dunes, cacti, tire marks, atmospheric dust and a start gantry.
- Vehicle models rebuilt with sculpted beveled body shells, sloped glass canopies, forged multi-spoke wheels, brake discs, LED signatures, carbon splitters/diffusers, side skirts, vents, mirrors and GT aero.
- Added a procedural equirectangular reflection environment for metallic paint, richer desert material noise, road normal/roughness maps, warmer directional lighting, tighter moving soft-shadow coverage, contact-shadow decals, fog and bloom.
- Desert mode is a long point-to-point race. The HUD shows distance percentage; AI opponents follow the desert route.

The app still loads Three.js and its post-processing modules from jsDelivr, so the browser needs access to that CDN. Render serves the game and Socket.IO server; GitHub stores the source.


### Local verification

`node --check public/main.js` passes. A full browser/WebGL render could not be verified in this build environment because outbound access to jsDelivr is unavailable; the client imports Three.js from jsDelivr at runtime.
