# Tanfolyam meghirdetése és lezárása

Egy alapfokú tanfolyam három helyen jelenik meg, de **két kapcsoló** vezérli.
A főoldali hirdetés és a menügomb közösen az `active` értékét követi;
a cikk kiemelése ettől függetlenül a `current` mezőt. Így a hirdetés már
lekerülhet, miközben a cikk még "Aktuális tanfolyam"-ként látszik.

Teljes, másolható [tanfolyami hirdetés](BLOGPOST_TEMPLATES.md#tanfolyami-hirdetés)
és [tanfolyami beszámoló](BLOGPOST_TEMPLATES.md#tanfolyami-beszámoló) is elérhető.
A képek, egymás melletti szöveg/fotó és szerzői kártya használatát a
[cikkírási útmutató](CONTENT_GUIDE.md) magyarázza.

| Hol jelenik meg? | Mi vezérli? | Fájl |
| --- | --- | --- |
| Főoldali hirdetés (CTA doboz, "Új tanfolyam") | `active` | [`data/tanfolyam.yaml`](../data/tanfolyam.yaml) |
| Felső menü gombja (pl. "Tanfolyam 2027") | `active` | [`data/tanfolyam.yaml`](../data/tanfolyam.yaml) |
| "Aktuális tanfolyam" kiemelés a `/tanfolyamok/` oldalon + jelvény a cikkben | `current` | `content/tanfolyamok/tanfolyam-<év>.md` |

A cikk `current` mezője tehát **nem** kapcsolja ki a főoldali hirdetést és a
menügombot - azt a `data/tanfolyam.yaml` `active` mezője teszi.

A böngészős **Pages & posts** szerkesztőben a **Course & FAQ** fülön
állíthatók a `current`, `milestones`, `contacts`, `flyer_images` és FAQ mezők;
a sorok hozzáadhatók, sorrendezhetők és törölhetők. A főoldali/menu `active`
kapcsolót ez a szerkesztő nem módosítja. A flyerhez a médiatárból is
választható kép, és a nem mentett tanfolyam valódi Hugo-előnézetben
ellenőrizhető. Részletek: [böngészős szerkesztés](CONTENT_GUIDE.md#böngészős-szerkesztés).

A **Page details → Card & banner photos → Featured image width (%)** mező
csak a cikk felső képét méretezi, középre igazítva és az arányait megtartva.
10–100% állítható; üres mezőnél 100%. A mentett érték `featuredImg.width`.
A meglévő tanfolyamok és túrabeszámolók bannerei 40%-ra vannak állítva.
A szövegközi képek, szórólapok, listakártyák és közösségi előnézetek nem változnak.

## 1. `data/tanfolyam.yaml` - főoldali hirdetés + menügomb

```yaml
active: true                        # true = hirdetés + menügomb látszik, false = mindkettő eltűnik
url: /tanfolyamok/tanfolyam-2027/   # ide mutat a menügomb
nav_text: "Tanfolyam 2027"          # a menügomb felirata
open:                               # a nyitott állapot szövegei MINDEN tanfolyamra (alapértékek)
  badge: "Aktuális tanfolyam"       # jelvény a cikk fejlécében, a /tanfolyamok/ kiemelt kártyájának címe
  summary: "..."                    # egy sor a kiemelt kártyán
  details_button: "Részletek és jelentkezés"
  contact_title: "Jelentkezem!"     # cím a kapcsolattartók fölött
  contact_text: "..."               # szöveg a kapcsolattartók fölött
closed:                             # a "jelentkezés lezárult" állapot szövegei MINDEN tanfolyamra (alapértékek)
  label: "Jelentkezés lezárult"     # kis felirat az értesítő fölött
  badge: "Betelt"                   # jelvény a cikk fejlécében, a listakártyán, a főoldali hirdetésen
  nav_tag: "betelt"                 # címke a menügombon
  message: "..."                    # Markdown; minden sor új bekezdés
  split_sentences: true             # minden mondat új sorba kerül (false: csak a te sortöréseid számítanak)
  summary: "..."                    # egy sor a /tanfolyamok/ kiemelt kártyáján
  button: "Kérdésem van"            # az értesítő gombja (a kapcsolattartókhoz ugrik)
  details_button: "Részletek"       # a kiemelt kártya gombja lezárt állapotban
  contact_title: "Kérdésed van?"    # a "Jelentkezem!" helyett
  contact_text: "..."               # szöveg a kapcsolattartók fölött
```

Hogy a jelentkezés le van-e zárva, **nem itt** dől el: az aktuális
(`current: true`) tanfolyam cikkének `applications_closed` mezője a
kapcsoló. Ezt követi a menügomb címkéje, a főoldali hirdetés, a
`/tanfolyamok/` kiemelt kártyája és a cikk is - nincs külön `full` sor.

- A menügomb csak akkor jelenik meg, ha a
  [`data/nav.yaml`](../data/nav.yaml)-ban `enable_nav_btn: true` is be van
  állítva (ezt általában nem kell piszkálni).
- Lezárt állapotban a főoldali hirdetés nem tűnik el, csak a szövege vált: a
  `content/_index.md` `global/cta` blokkjának `full_eyebrow`, `full_title`,
  `full_title_suffix`, `full_description` és `full_link_text` mezőit használja
  (ha egy hiányzik, a megszokott szöveg marad). Újranyitáskor elég a cikkben
  az `applications_closed` mezőt `false`-ra állítani.
- A `closed:` alapszövegeket egy tanfolyam cikke felülírhatja a saját
  `applications_closed_*` mezőivel (lásd 2. pont), így a következő tanfolyamnál
  nem kell a sablonhoz nyúlni.
- A főoldali hirdetés szövege **nem** itt van, hanem a
  [`content/_index.md`](../content/_index.md) `global/cta` blokkjában (lásd 3.
  pont). Az a blokk `data_gated: tanfolyam` sorral kötődik ehhez a fájlhoz -
  ezt a sort ne töröld, különben a hirdetés az `active` értékétől függetlenül
  mindig látszani fog.

## 2. A tanfolyam cikke - `content/tanfolyamok/tanfolyam-<év>.md`

```yaml
---
date: 2026-10-02T00:00:00Z          # a meghirdetés dátuma, ez alapján rendeződik a lista
title: Alapfokú tanfolyam (2027)
current: true                       # true = "Aktuális tanfolyam" kiemelés és jelvény
applications_closed: false          # true = lezárt jelentkezés: tájékoztató, jelvény, "Kérdésed van?" a "Jelentkezem!" helyett
# Opcionális szövegek, ha hiányoznak, a data/tanfolyam.yaml `closed:` alapértékei jelennek meg:
# applications_closed_label, _message (Markdown), _badge, _summary, _button, _contact_title, _contact_text
author_id: ""                      # a valódi szerző közös személyazonosítója
participant_ids: []                 # csak ennek a tanfolyamnak a résztvevői
faq: []                            # opcionális, lenyitható GYIK a cikk szövege után
article_image_width: 85             # normál Markdown képek szélessége %-ban
thumbImg:
  image_path: /images/hero/ftsk-cave-hero.jpg
featuredImg:
  image_path: /images/hero/ftsk-cave-hero.jpg
flyer_images: []                    # opcionális szórólap-kép(ek), pl. - image_path: /images/tanfolyamok/<slug>/szorolap.webp
milestones:                         # opcionális - az idővonal a cikk tetején
  - label: Jelentkezés
    date:                           # valós dátum: YYYY-MM-DD; üres = még nem ismert
    estimated: false                # true = "(becsült)" felirat egy kitöltött dátum mellett
  - label: Vizsga
    date:                           # üres = "Dátum még nem ismert"
    estimated: false
contacts: []                       # valós kapcsolattartók nélkül nincs "Jelentkezem!" szakasz
seo:
  page_description: ""             # rövid, tényszerű összefoglaló
  featured_image: ""               # opcionális másik helyi fotó a közösségi kártyához
  open_graph_type: article
  no_index: false
draft: true                         # ellenőrzés után false
---
```

- Egyszerre **csak egy** publikált cikkben legyen `current: true`.
  Az első ilyen cikket emeli ki az oldal; további `current: true` cikkek
  nem kerülnek az archívumba sem, ezért a régi cikket állítsd `false`-ra.
- A `current: true` cikk alatt nincs "Korábbi tanfolyamaink" ajánló.
  A többi tanfolyami cikk alatt az ajánló továbbra is megjelenik.
- A `date` a meghirdetés dátuma legyen, ne a jövőbeli tanfolyamkezdés.
  Normál buildben a jövőbeli dátumú vagy `draft: true` cikk nem jelenik meg.
  Az archívum évszűrője a `date` évére szűr, nem a címben szereplő évre.
- Az idővonalon a lépések állapota (kész / folyamatban / következik)
  automatikusan számolódik a mai dátum alapján, a build idején. A dátumokat
  időrendben add meg. A dátum egy szakasz kezdetét jelöli: az elkezdett
  szakasz a következő kezdetéig folyamatban van. A jövőbeli és dátum nélküli
  lépések következők; az utolsó lépés a dátuma után kész. A lépések száma
  és címkéje nem kötött, nem csak négy mérföldkő adható meg.
- Ha nincs `milestones`, `contacts` vagy `flyer_images`, az adott szakasz
  egyszerűen nem jelenik meg - archív tanfolyamnál nyugodtan maradhatnak is.
- Minden tanfolyam saját résztvevőlistát kap. A résztvevőhöz több szerep is
  választható a közös, Workbenchben szerkeszthető szerepkatalógusból
  (`roles: [turavezeto, kutatasvezeto]`). A **Manage global participant roles** gombbal
  új szerep is létrehozható kódmódosítás nélkül. Egy résztvevő későbbi tagsága nem
  változtatja meg ezt a listát. Ugyanazt a személy-ID-t és portrét használd újra,
  ne hozz létre külön éves másolatot. A kapcsolattartó neve is közös rekordból
  jön; az email és telefon is a személyrekordban van, a cikkben csak a szerep:
  `contacts: [{person: drexler-mate, role: szervező}]`.
  A kereshető kiválasztók a **Pages & posts → Contact cards** fülön elérhetők.
  Az elérhetőségeket a kattintható személyjelvényen keresztül a
  **People & portraits** felületen szerkeszd. Normál tagkártyák és profilablakok
  nem mutatnak emailt vagy telefont, csak a kapcsolattartói kártyák.
- A megjelenés sorrendje: cím és szerző, mérföldkövek, fejlécfotó,
  szórólapok, cikk, GYIK, résztvevők, kapcsolattartók. Ezeket ne ismételd meg
  kézzel a törzsszövegben.
- A GYIK a `faq` lista `question` és `answer` mezőiből készül. A válaszok
  Markdownnal formázhatók; a [cikkírási útmutató](CONTENT_GUIDE.md#gyik-lenyitható-kérdések-és-válaszok)
  teljes példát ad. Csak egyeztetett jelentkezési adatokat és feltételeket írj bele.
- Saját fotóhoz `thumbImg` és `featuredImg` állítható. A tanfolyam
  közösségi előnézete alapértelmezésben a `featuredImg.image_path` fotót
  használja; a `seo.featured_image` mezőben más helyi fotó is megadható.
  Ez nem változtatja meg a fejlécet vagy a listaképet.

## 3. Főoldali hirdetés szövege - `content/_index.md`

```yaml
   -
      _bookshop_name: global/cta
      data_gated: tanfolyam          # ez köti a data/tanfolyam.yaml "active" mezőjéhez
      eyebrow: Új tanfolyam
      title: "Jelentkezz a "
      title_suffix: "2027-es alapfokú barlangász tanfolyamunkra!"
      description: >-
         ...
      link:
         text: Bővebben
         url: /tanfolyamok/tanfolyam-2027/
      note: ...
```

Új tanfolyamnál az évszámot, a leírást és a `link.url`-t kell frissíteni.

## 4. Teendők - tanfolyam megnyitása

1. Hozd létre a `content/tanfolyamok/tanfolyam-<év>.md` fájlt (a 2. pont
  mintájára), `current: true` és `draft: true` értékkel.
2. Töltsd ki a szöveget, dátumokat, valódi kapcsolattartókat és képeket;
  cseréld ki vagy töröld a helyőrzőket.
3. Az előző tanfolyam cikkében állítsd `current: false`-ra (ha még nem volt).
4. Teszteld helyben a draftot, majd állítsd `draft: false`-ra. Sima `hugo`
  buildben is ellenőrizd, hogy a cikk elérhető a megadott URL-en.
5. `data/tanfolyam.yaml`: `active: true`, és frissítsd az `url`-t és a
   `nav_text`-et az új tanfolyamra.
6. `content/_index.md`: frissítsd a `global/cta` blokk szövegét és linkjét.
7. Ellenőrizd, hogy a főoldali hirdetés, menügomb és tanfolyami kiemelés
  ugyanarra a megfelelő cikkre vezet, és csak egy aktuális tanfolyam van.

## 5. Teendők - tanfolyam lezárása

A lezárás két lépésben is történhet, igény szerint:

- **Lezárult a jelentkezés** (pl. betelt a próbatúrák létszáma; még lehet kérdezni, de jelentkezni már nem):
  a cikkben `applications_closed: true` (a szerkesztőben: **Course & FAQ** →
  *Applications closed*, ugyanott a szövegek is átírhatók) - ez az egyetlen
  kapcsoló, és csak az aktuális (`current: true`) tanfolyamra hat. A cikk
  tetején megjelenik a tájékoztató, a fejlécben jelvény
  látszik, a "Jelentkezem!" szakasz "Kérdésed van?" címet kap, a `/tanfolyamok/`
  kiemelt kártyáján pedig jelvény és egysoros megjegyzés. Minden szöveg a
  `data/tanfolyam.yaml` `closed:` blokkjából jön, a cikk saját
  `applications_closed_*` mezői felülírják. A cikk szövegében a jelentkezésre
  vonatkozó sort húzd át (`~~szöveg~~`).
- **Jelentkezés vége** (a tanfolyam még fut, de már nem toborzunk):
  `data/tanfolyam.yaml` → `active: false`. Eltűnik a főoldali hirdetés és a
  menügomb, a cikk továbbra is "Aktuális tanfolyam".
- **Tanfolyam vége / archiválás**: a cikkben `current: false`. A tanfolyam
  átkerül a "Korábbi tanfolyamaink" közé.
  - Ilyenkor érdemes a cikk szövegét múlt időbe tenni / beszámolóvá bővíteni
    (lásd [`CONTENT_GUIDE.md`](CONTENT_GUIDE.md)), a `contacts` blokkot pedig
    törölni, hogy az archív oldalon ne legyen "Jelentkezem!" szakasz.

A meglévő cikket bővítsd; ne hozz létre ugyanahhoz a tanfolyamhoz új
beszámoló-fájlt. A szerző eredeti történetét ne írd át; a toborzó szöveg
lezárását vagy a tényszerű beszámoló hozzáadását kezeld külön. A meglévő
`date` maradjon meg, a résztvevőket a `participant_ids` mezőben frissítsd.

A `content/_index.md` hirdetésszövegét lezáráskor nem kell törölni - az
`active: false` elrejti, és a következő tanfolyamnál csak át kell írni.
