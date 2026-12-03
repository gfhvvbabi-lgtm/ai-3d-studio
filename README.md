# ai-3d-studio
AI-powered mobile 3D creation studio

## Magisch-tropische vallei

Open de hoofdversie via `?project=tropical` of kies **Magisch-tropische vallei** in de projectlijst.
**Camera** herstelt het schuine overzicht en **Boven** geeft een orthografisch bovenaanzicht.
Kies in **Object Inspector** een gebied of object om het te focussen, te verplaatsen, te draaien,
te schalen of een materiaalkleur aan te passen. Bewaar een aangepaste scène met **Exporteer GLB**
en open die later via **Open GLB**.

De zomereiken en de boomkikker gebruiken de modellen uit Stadspark. De boerderijdieren
lopen en grazen of pikken in hun eigen omheining. De boomkikker zit aan de zuidoostoever van de
visvijver. In de mijnen lopen twee doorlopende trappen naar de koperterrassen en het goud- en zilverterras.

Open [Vallei · Kabouter](valley-play.html) om de omgeving te voet te bezichtigen. De verkenner
gebruikt de bestaande kabouter met een hoogte van 1,28 m en ondersteunt joystick, vrije camera
en WASD. De Android-versie maakt gebruik van dezelfde wereld en kan offline worden gespeeld.
Het script `vallei-android/build.sh` bouwt de APK met Android build-tools, Three.js 0.180.0 en een lokale ondertekeningssleutel.

De looproutes, boerderijhekken, open poort en mijnkar kunnen worden gecontroleerd met
`node test/valley-walk.test.mjs` nadat Three.js 0.180.0 lokaal is geïnstalleerd.

## Blokgloed

Open AI 3D Studio met `?project=blokgloed` of kies **Blokgloed · 3D-blokken** in de projectlijst.
De zes kleuren zijn afzonderlijke 3D-objecten. Je kunt ze selecteren, draaien en als GLB exporteren.
`blender -b -t 4 -P assets/blokgloed/build.py` maakt het GLB-bestand en de mobiele tegels opnieuw.
