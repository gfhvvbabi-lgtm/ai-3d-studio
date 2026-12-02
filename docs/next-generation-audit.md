# Studio 2.0 technische audit

Baseline: main op `1c2dce60e86537a5d1ea263fb5daed7e71d07ee4`, met webversie 1.0.2. De herstelbasis is de oorspronkelijke commit. De bestaande offline Android-entry blijft studio-v102.js.

| Onderdeel | Bevinding | Gevolg en aanpak |
| --- | --- | --- |
| Entry en dependencies | index.html gebruikt Three.js r180 via importmap. studio.js, studio-v07.js, studio-v101.js en level.js zijn oudere varianten. | Alleen de web-entry vervangen. Historische modules behouden, waaronder de APK-entry. Versies en Android-lockstep later consolideren. |
| Renderer en licht | WebGLRenderer met ACES, PBR-materialen, PMREM bij Villa/TITAN en optionele Bloom. renderloop, kwaliteitsinstellingen, editor en projectlifecycle stonden in dezelfde module. | Rendererinstellingen, framebeleid en resourcemanagement isoleren. WebGPU, nieuwe effecten en shaders uitstellen tot apparaatmetingen. |
| Schaalbaarheid | Tegels gebruiken instancing. Villa maakt veel losse meshes en deelt materialen. PCF-schaduwen en bloom voegen rasterwerk toe. | Cellulaire batches en instancing eerst meten in een aparte scène. Villa automatisch samenvoegen zou selectie, gameplay of export kunnen veranderen. |
| Geometrie, materialen en resources | Projectcleanup dedupliceert materiaal, geometrie en textuur maar miste instance- en skeletonbuffers. Losgekoppelde modellen kunnen buiten traversal vallen. Villa genereert texturen en PMREM synchroon. | Projectgebonden cleanup incl. instancing en skeletons. Assetcaching, lifecycle van externe assets en gedetailleerde Villa-profiling blijven open. |
| Camera, animatie en input | OrbitControls, tapselectie via raycast op de hele scène, Garden heeft een volgcamera en eigen input. TITAN gebruikt AnimationMixer en clips voor hiërarchische onderdelen. | Bestaand gedrag behouden. Raycast, bounds-update en scenegraphkosten gericht profileren vóór een nieuw selectiesysteem. |
| Gameplay en opslag | Level/Neon delen level-v101, Garden heeft een eigen state en botsingslogica. Legacy JSON-import, lokale opslag, eigen touchhandlers. | Geen gedragsmigratie in deze fase. De aan timing en beweging gekoppelde framestap vereist aparte fixed-step regressietests. |
| GLB | Binaire headercontrole, loader/exporter en animatieclips. Geen grootte- of decoded-budgetcontrole. GLB kan resource-URI's declareren. | Losse web-importmodule met containerlimiet en expliciet lokale afhankelijkheden. Complexe of gecomprimeerde modellen vereisen aparte budgetten en decoderbeleid. |
| Android & CI | Java 17, AGP 8.9.2, Gradle 8.11.1, SDK 35. Offline bundel kopieert Three.js inclusief licentie. WebViewAssetLoader, bestands-/contenttoegang uit, eigen lifecycle. Workflow verifieert en publiceert een debug-APK. | Offline bronpad expliciet behouden. Geen SDK-upgrade of nieuwe release. Werkelijke buildstatus en Android-rendering afzonderlijk verifiëren. |
| Fouten en browser | Module-uitval vóór de entry kan de status op Laden laten staan. Contextverlies heeft geen eigen gebruikersfeedback. Browsers hebben verschillende GPU-limieten. | Contextverlies tijdens testen zichtbaar maken. Werkelijke cijfers uit renderer.info en requestAnimationFrame tonen, zonder VRAM of CPU/GPU-bottleneck te schatten. |

Deze eerste 2.0-increment bouwt het meetbare renderfundament. Optimalisaties in productie-assets, ECS, modellering, physics, world streaming, Android-export en AI-commando's volgen als afzonderlijke wijzigingen met eigen regressietests.

## Villa als productieproef voor instancing

In de webpreview worden 213 gevelstenen en 480 dakpannen bij generatie gegroepeerd per materiaal en afmeting. Zeven batches delen twee boxgeometrieën; de plaatsing, dakhelling, schaduwinstellingen en het totale aantal driehoeken blijven gelijk. De inspector toont de decoratiegroepen per batch. De optimalisatie is opt-in voor de Villa-viewport, zodat de Garden Quest-scène en de offline Android-entry hun bestaande objectstructuur gebruiken.

De Three.js-test vergeleek beide door de echte Villa-builder gegenereerde scènegraphs. Het verschil is 686 meshobjecten. Dit is een structurele telling; schaduwpasses, culling en frametijden op Android vereisen meting op het toestel.
