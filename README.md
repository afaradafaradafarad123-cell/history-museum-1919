# متحف 1919 التفاعلي — The 1919 Interactive Museum

الرفيق الرقمي لبحث «أثر ثورة 1919م في الوحدة الوطنية والمواطنة والهوية المصرية» لعبد الرحمن هشام.
ثلاث قاعات (الوحدة الوطنية، المواطنة، الهوية المصرية)، خط زمني من 18 حدثًا، معرض وثائقي،
فكرة مركزية وحكم، وسجل سبعة مصادر — بمرافقة هوتارو صوتًا وكتابة، ووضع عرض تلقائي للجنة.

كل المحتوى التاريخي من البحث نفسه فقط؛ وما اختلفت فيه المصادر مذكور اختلافه صراحة.

## التشغيل محليًا
```bash
npm install
npm run dev
```

## النشر على GitHub Pages
1. أنشئ مستودعًا جديدًا على GitHub (مثلًا `history-museum-1919`) واجعله عامًا.
2. أضف المستودع إلى صلاحيات تطبيق Muse على GitHub واضغط Save.
3. في المستودع: Settings → Pages → Source: **GitHub Actions**، وفعّل Actions إن طُلب.
4. ملف النشر `.github/workflows/deploy.yml` (يُرفع يدويًا من واجهة GitHub لأن التطبيق لا يملك صلاحية workflows):
   يستخدم npm ci ثم npm run build مع `NEXT_PUBLIC_BASE_PATH=/<اسم المستودع>` ويرفع مجلد `out`.
5. تأكد أن `package-lock.json` مرفوع في المستودع (بدونه يفشل التثبيت).

## النشر على Vercel
اربط المستودع بـ Vercel؛ إعدادات Next.js الافتراضية تكفي (بدون basePath).

## ملحوظات
- الصور والصوت مضمّنة base64 داخل `lib/assets.ts` و`lib/voice.ts` لتسهيل الرفع النصي.
- كلمة سر العرض التلقائي مضبوطة في `components/museum.tsx` (بوابة خفيفة لا حماية حقيقية).

## ملف النشر الكامل (الصقه في `.github/workflows/deploy.yml`)

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - uses: actions/configure-pages@v5
      - run: npm ci
      - run: npm run build
        env:
          NEXT_PUBLIC_BASE_PATH: /${{ github.event.repository.name }}
      - uses: actions/upload-pages-artifact@v3
        with:
          path: out
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

خطوات التفعيل مرة واحدة: تبويب **Actions** → اضغط **Enable Actions on this repository** إن ظهر، ثم **Settings → Pages → Source: GitHub Actions**. بعدها كل رفع على `main` ينشر تلقائيًا.
