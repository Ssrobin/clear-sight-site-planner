# Optoline Roadmap

- [x] Design system + brand "Optoline" (modern, professional, families)
- [x] Public pages: Home, Shop (+ category filter), Product detail, Try-On, Services, Book eye test, About, Contact
- [x] Cart + checkout: Cash on Delivery, JazzCash, Easypaisa (manual: customer sends to shop number + enters transaction ID; admin confirms)
- [x] Virtual Try-On (camera + photo, frame overlay)
- [x] AI assistant chat (Lovable AI), one conversation saved on the device (localStorage)
- [x] Direct chat with owner (floating widget) -> admin inbox with replies
- [x] Admin dashboard: messages, orders, appointments, products (add photos/edit/delete), site settings
- [x] Head metadata on every route

## Current continuation
- [x] Current Gemini Flash model and native authorization-key support implemented (direct test returned Google 503; no further tests requested)
- [x] Product-specific photographic, face-angle-aware try-on implemented; further verification stopped at user's request
- [x] Email work stopped: user confirmed Optoline sender name already works; no domain for order emails
- [x] WhatsApp order share link and editable Business number in admin settings
- [x] Remove warranty and exchange promises
- [x] Owner-only secure provider key entry/replacement (save/remove verified before testing was stopped)
- [x] Copy tracking ID, photo download and prescription file validation added; further testing stopped
- [x] Storage writes bound to signed-in prescription owner; published product photos only for visitors
- [x] Automatic WhatsApp sending deferred by user's narrowed request; only editable contact number requested now
- [x] Stop further tests at user's request; no extra scans or browser runs
