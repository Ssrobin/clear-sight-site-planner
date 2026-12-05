# Optoline ko Render, Koyeb ya Railway par chalana

Yeh app Node server ke saath chalti hai. Static hosting ya sirf `vite preview` deploy na karein. Repository mein `Dockerfile`, `render.yaml`, health route `/api/health` aur start command maujood hain.

## Pehle samjhein: kya kahin bhi chalega aur kya Lovable-specific hai

| Cheez | Render / Koyeb / Railway par |
| --- | --- |
| Shop, cart, checkout, orders, customer login, admin | Chalega, lekin wahi Lovable Cloud database/auth use hota rahega. Internet aur public backend env vars zaroori hain. |
| Product photos aur prescriptions | Chalenge; photos private storage ke signed URLs se aati hain. |
| Realistic try-on | Chalega. Browser camera ke liye HTTPS aur camera permission chahiye. Face model Google/MediaPipe CDN se load hota hai. |
| Groq, Gemini, OpenRouter aur admin mein provider/key selection | Chalega. Groq default main hai; baqi external backups hain. |
| Lovable AI backup | Sirf jahan `LOVABLE_API_KEY` maujood ho (Lovable). External hosting par yeh backup call nahi hota. |
| Lovable Cloud database, auth aur storage | Ye managed services hain, app ke saath Render par move nahi hote. External app inhein secure public API se use karti hai. |
| Automatic WhatsApp | Apne Meta Cloud API token, phone-number ID aur approved template se chalega. Lovable WhatsApp connector ki zaroorat nahi. |
| Order email | Resend se chalegi. Customers ko bhejne ke liye Resend mein verified sender domain chahiye; domain ke baghair customer delivery ka guarantee nahi. |
| Lovable editor preview, preview comments, Lovable publish button | Sirf Lovable mein milte hain; external host par expected nahi. |

## Step 1 — code aur database

1. Is project ka latest code GitHub repository mein hona chahiye.
2. Database migration pehle hi Lovable Cloud par apply ho chuki hai. External host ke liye alag database ya service-role key nahi chahiye.
3. Render/Koyeb/Railway mein repository connect karein aur **Node server** ya **Docker** deploy select karein.

## Step 2 — basic environment variables

Har hosting ke **Environment / Environment Variables** section mein ye values add karein:

- `VITE_SUPABASE_URL` aur `SUPABASE_URL`: same backend URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY` aur `SUPABASE_PUBLISHABLE_KEY`: same publishable key.
- `AI_KEYS_ENCRYPTION_SECRET`: ek strong random secret. Admin keys dono hostings par decrypt karne ke liye Lovable aur external host par **bilkul same** hona chahiye. Secure form ka Generate aur Copy use karein. Secret badalne ke baad admin mein AI keys dobara save karein.
- `AI_PROVIDER`: optional forced override. Admin ki provider selection kaam karne ke liye isay unset chhorein; store ka current default Groq hai.
- `GROQ_API_KEY`: Groq console ki key.
- `GEMINI_API_KEY`: backup ke liye optional.
- `OPENROUTER_API_KEY`: doosra backup, optional.
- `HOST`: `0.0.0.0`.
- `PORT`: hosting normally khud deti hai; manually `3000` set karna ho to kar dein.

**`SUPABASE_SERVICE_ROLE_KEY` aur `LOVABLE_API_KEY` external host par add na karein.** App ke server code ko ab service-role key ki zaroorat nahi.

## Step 3 — Render

### Existing service (aapki current site)

1. Render Dashboard → existing `robin-i77s` service → **Settings**.
2. Repository ka latest branch connected hona chahiye.
3. **Build Command**: `bun install --frozen-lockfile && bun run build`
4. **Start Command**: `node .output/server/index.mjs`
5. **Health Check Path**: `/api/health`
6. **Environment** mein upar wale variables add karein. Admin selection use karne ke liye `AI_PROVIDER` unset chhorein.
7. **Manual Deploy → Deploy latest commit** karein.
8. URL wahi rahega: `https://robin-i77s.onrender.com/`.

### Nayi service

Repository ke `render.yaml` se **Blueprint / Infrastructure as Code** deploy karein, phir secret env vars dashboard mein add karein. Free instance inactivity ke baad slow cold-start kar sakta hai; yeh hosting limitation hai, AI failure nahi.

## Step 4 — Koyeb

1. Koyeb → **Create Service → GitHub** → repository select karein.
2. Builder **Dockerfile** choose karein; repository root ka `Dockerfile` use hoga.
3. Port `3000` aur health check `/api/health` rakhein.
4. Environment mein basic variables add karein. Admin selection use karne ke liye `AI_PROVIDER` unset chhorein.
5. Deploy karein. Koyeb ka HTTPS URL camera try-on ke liye suitable hai.

## Step 5 — Railway

1. Railway → **New Project → Deploy from GitHub Repo**.
2. Service repository root ko point kare; Railway `Dockerfile` detect karega.
3. **Settings → Deploy → Healthcheck Path**: `/api/health`.
4. **Variables** mein basic variables add karein. Admin selection use karne ke liye `AI_PROVIDER` unset chhorein.
5. Public domain generate karein aur deploy karein. Railway `PORT` khud inject karta hai.

## Step 6 — Admin AI keys

1. External URL par `/auth` se owner account mein sign in karein.
2. Admin → Site settings → AI assistant engine aur Provider API keys.
3. Key save karein. Key encrypted database mein save hoti hai; UI kabhi value show nahi karti.
4. Agar saved key ka encryption secret mismatch ho to app error dene ke bajaye `GROQ_API_KEY`, `GEMINI_API_KEY` ya `OPENROUTER_API_KEY` hosting variable par fallback karti hai.
5. External par initial default order: Groq → Gemini → OpenRouter. Admin selection pehle aati hai, phir backups. `AI_PROVIDER` set ho to woh admin selection par forced override hai.
6. Lovable par selected provider fail ho to Lovable AI backup hai. External par Lovable AI call nahi hoti.

## Step 7 — signup aur password-reset emails

Code current website ka origin use karta hai, is liye Render ka URL redirect mein jayega. Backend Auth ki **allowed redirect URLs** mein external origin aur ye paths allow karwana zaroori ho sakta hai:

- `https://robin-i77s.onrender.com/auth`
- `https://robin-i77s.onrender.com/reset-password`

Koyeb/Railway ke liye unke actual HTTPS origins ke same paths add karwayen. Yeh Lovable Cloud Auth configuration hai; external environment variable se redirect allowlist change nahi hoti.

## Step 8 — automatic WhatsApp (Meta Cloud API)

1. Meta Developer App mein WhatsApp product aur permanent/system-user token configure karein.
2. WhatsApp Manager mein **Utility** category ka approved template banayein, masalan naam `order_confirmation`.
3. Template body mein exactly 3 variables hon: `{{1}}` order number, `{{2}}` tracking ID, `{{3}}` total. Example: `Your Optoline order #{{1}} is received. Tracking ID {{2}}. Total {{3}}. We will contact you for confirmation.`
4. Hosting env vars add karein: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ORDER_TEMPLATE_NAME`.
5. `WHATSAPP_TEMPLATE_LANGUAGE` mein template ka code, masalan `en_US`. `WHATSAPP_API_VERSION` optional hai; default `v25.0`.
6. Redeploy karein. Naya order success page khulne par notification ek dafa claim hoti hai; duplicate refresh se repeat send nahi honi chahiye.
7. Admin ka editable WhatsApp number customer ke manual “Confirm with owner” link ke liye hai. Meta sender phone-number ID ald cheez hai.

Meta approval, template rules ya account billing ka failure hosting code se fix nahi hota. Template approve hone se pehle automatic business-initiated messages nahi jayenge.

## Step 9 — Resend order emails

1. Resend account mein domain verify karein jab domain mil jaye.
2. Sender masalan `Optoline <orders@your-domain.com>` banayein.
3. `RESEND_API_KEY`, `RESEND_FROM_EMAIL` aur optional `RESEND_REPLY_TO` add karke redeploy karein.
4. Checkout mein customer email optional hai; email na ho to order phir bhi place hota hai, email skip hoti hai.
5. Resend ka testing sender aksar sirf account-owner ko deliver karta hai. Customers ke liye verified domain zaroori hai.

## Step 10 — deploy ke baad khud checklist

User ke kehne par automated testing nahi ki gayi. Deploy ke baad aap ye manually check karein:

1. `/api/health` kholein: `ok: true`.
2. Shop aur product photos kholein.
3. Login/signup aur admin provider key save karein.
4. AI chat ko Roman Urdu mein ek sawaal karein.
5. HTTPS par camera try-on permission dein aur photo download karein.
6. Test order place karein, tracking page kholein.
7. WhatsApp/Resend env configured hon to confirmation receive check karein; provider logs mein koi template/domain error dekhein.

## Saare hosting environment variable names (sirf names)

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
AI_KEYS_ENCRYPTION_SECRET
AI_PROVIDER
GROQ_API_KEY
GEMINI_API_KEY
OPENROUTER_API_KEY
WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_ORDER_TEMPLATE_NAME
WHATSAPP_TEMPLATE_LANGUAGE
WHATSAPP_API_VERSION
RESEND_API_KEY
RESEND_FROM_EMAIL
RESEND_REPLY_TO
HOST
PORT
```
