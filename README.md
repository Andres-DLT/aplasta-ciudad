# Aplasta Ciudad

**[Jugar en el navegador](https://andres-dlt.github.io/aplasta-ciudad/)** · [Ficha en el portafolio](https://andres-dlt.github.io/?lang=es&q=aplasta-ciudad) · [English guide](README.en.md)

Elige un monstruo y golpea la base de un edificio. Fíjate en qué pisos caen al perder apoyo. La ciudad se construye por piezas para que el daño dependa de dónde atacas y puedas planear el siguiente golpe.

[Código](#guía-del-código) · [Inicio local](#ejecutarlo-en-local) · [Pruebas](#pruebas) · [Récords mundiales (Supabase)](#récords-mundiales-supabase)

Eres un monstruo gigante que arrasa una ciudad costera en cuatro minutos mientras el ejército intenta detenerte. Juego de arcade en 3D que se ve como una acuarela pintada a mano, hecho con JavaScript y three.js, que se juega en el navegador con teclado, pantalla táctil o control.

**Jugar:** https://andres-dlt.github.io/aplasta-ciudad/

![Aplasta Ciudad en acuarela: el reptil de fuego, junto al mar, escupe un chorro de fuego sobre las casas de la ciudad, que empiezan a arder](docs/screenshot.png)

## Guía del código

Para ajustar una partida, sigue la lógica de [`game.js`](game.js) y las reglas de [`campaign.js`](campaign.js). Comprueba que ganar una ciudad permite continuar la campaña y revisa los escenarios de [`pruebas/`](pruebas/).

### Comprobación práctica

La puntuación local y la tabla mundial son independientes. Si una campaña válida falla al guardar, anota el nivel y el modo de juego. Compara el límite de campaña de [records.sql](supabase/records.sql) con el de la función desplegada. El archivo del repositorio admite los niveles 1 a 9. Publicar la web no actualiza automáticamente la base de datos.

## Prueba guiada

Acércate a un edificio y ataca. Compara la puntuación con el porcentaje de destrucción antes y después del impacto. Son dos medidas distintas de la partida. Sigue la lógica en [el juego](game.js), [la ciudad](city.js) y [los efectos](fx.js).

```mermaid
flowchart LR
  A["Controles"] --> B["Movimiento y ataque"] --> C["Impacto"] --> D["Daño en la ciudad"] --> E["Puntuación y efectos"]
```

## Cómo se juega

Derriba al menos el 90 % de la ciudad antes de que el reloj de 4:00 llegue a cero. Pierdes si te quedas sin vida o sin tiempo. Cada partida trae una ciudad distinta, con su nombre en pantalla: al terminar eliges repetir la misma, pasar a otra o volver al menú.

**El menú** se usa igual con el mouse, el teclado, un control o el dedo. JUGAR está siempre arriba y empieza con lo que ves a la derecha: el modo, su meta y tu monstruo. Debajo cambias el modo, el monstruo, el cielo (el de la ciudad o noche) y la ciudad, con las flechas `<` `>` de cada fila (clic, o ← → en el teclado) o abriendo la lista completa (clic en la fila, o Enter). Abajo, CON AMIGOS tiene las dos formas de jugar con alguien más (una sala en línea, o los celulares como control de una pantalla grande) y AJUSTES tiene los controles, el sonido (todo, la música y los efectos, cada uno con su volumen; la música se puede apagar para jugar solo con los efectos), la cámara tranquila, el clima (quitar la lluvia, la nieve, la arena y las flores), los gráficos (altos, o ligeros: sin sombras y con menos humo, para un celular que se calienta o va lento), tus récords, instalar el juego y empezar la campaña de cero. En el teclado: ↑ ↓ para elegir (mantenidas, recorren la lista hasta el final), ← → para cambiar, Enter para aceptar y Esc para volver. Con el dedo, las listas largas (AJUSTES, el modo y sus ciudades) se deslizan, muestran una orilla suave donde siguen, y al tocar un interruptor o volver de otra pantalla se quedan donde ibas; deslizar de lado sobre el monstruo muestra el siguiente, y la hoja del modo se cierra arrastrando su orilla. En la pausa (P o Esc) puedes seguir, reiniciar, cambiar el sonido, la música, los efectos y la cámara o salir al menú principal. Lo que elijas del sonido se guarda en el navegador. Si cambias de pestaña o de ventana a media partida, el juego se pone en pausa solo. En un teléfono en vertical, el menú aparece también como botones grandes bajo la imagen.

Hay siete monstruos, todos diseños propios hechos con bloques, y cada uno juega distinto. Se empieza con tres (Reptil, Cangrejo y Pulpo); los jefes de los niveles 1 al 4 de la campaña dan los otros cuatro. Con amigos están todos abiertos.

- **Reptil de fuego:** el equilibrado; su aliento prende los edificios y el fuego trepa de piso en piso.
- **Cangrejo blindado:** aguanta más golpes y sus pinzas cortan una columna entera, del techo a la calle; su especial es vapor hirviente.
- **Gólem de lava:** lento y pesado, de puño fuerte; deja charcos de lava al caminar que queman soldados, tanques y casas de madera, y escupe lava.
- **Pulpo marino:** sale del mar lejos de la costa y nada rápido; sus tentáculos llegan lejos y arrastran pedazos de los edificios hacia él. Al salir trae un tsunami: la ola se levanta en el mar, rompe sobre el muelle y sube por las calles como una pared de espuma, cada vez más lenta, y en las ciudades con río (París, Londres) el agua también se sale por las orillas. El agua solo entra por donde la dejan las calles. Se lleva lo que encuentra (los coches, las bancas, las sombrillas y los puestos flotan y quedan como chatarra donde se va el agua, los árboles y los postes caen, arrastra a los soldados y tumba la planta baja de unas cuantas casas de madera junto al mar), los escombros flotan con la corriente, y luego todo se escurre de regreso al mar. Mientras dure, camina más rápido en el agua y los demás monstruos más lento. Cuando el agua ya se fue, su pisotón levanta otra ola, más chica, a su alrededor.
- **Ala Relámpago:** rápida y frágil, con alas en los brazos; su golpe es un barrido ancho y su especial es una descarga en cadena que salta de un edificio a otro, revienta el vidrio y deja las cuadras sin luz.
- **Escarabajo Titán:** blindado y lento; su cuerno lanza bloques por el aire y su especial es una embestida que atraviesa manzanas enteras en línea recta.
- **Gorila Glaciar:** pesado, de puños enormes que golpean el suelo; su aliento congela edificios y tropas, y lo congelado se rompe de un solo golpe.

**Mods (Ajustes › Mods):** apagados de inicio. Al activarlos se suman seis personajes de parodia, sin relación con las personas reales, como caricaturas gigantes con el mismo trato para todos y un atuendo propio cada uno: Claudia Sheinbaum (energía solar), AMLO (batazo y carrera al home), Enrique Peña Nieto (lluvia de reformas), Donald Trump (tiro de golf), Vladímir Putin (llave de judo e invierno ruso) y Elon Musk (propulsor de cohete). Funcionan en todos los modos; sus partidas no entran a los récords mundiales.

Los modos:

- **Campaña:** nueve ciudades reales seguidas, cada una más difícil: Copacabana, Guadalajara, la Torre Eiffel, el Coliseo, las pirámides, el Big Ben, Tokio de noche, Nueva York y, al final, la Ciudad de México de noche. Quien ya iba avanzado en la campaña de seis niveles sigue en la misma ciudad. En cada nivel derribas una parte de la ciudad (del 60 % al 85 %) y entonces cae del cielo un robot gigante, el jefe del nivel: tienes que vencerlo para pasar. Al superar un nivel eliges uno de tres poderes, que te acompañan el resto de la campaña. Si pierdes, repites el mismo nivel con tus poderes; tu avance se guarda en el navegador.
- **Contrarreloj:** el modo de siempre, 4 minutos para llegar al 90 %.
- **Libre:** sin reloj; la partida acaba cuando llegas al 90 % o te quedas sin vida.
- **Reto diario:** una ciudad que sale de la fecha, la misma para todos ese día, con sus propios récords y una regla distinta cada día: todo de vidrio, noche de rayos, poca gravedad, día de titanes (el combo cuesta la mitad), coches explosivos, puños de fuego, a toda prisa (dos minutos) o lluvia de meteoritos. Al terminar dice cuál toca mañana.
- **2 Jugadores:** los dos monstruos juntos contra el reloj y el ejército. Se juega en una sala en línea, cada quien en su pantalla, o con los celulares como control, con la pantalla dividida. Si uno cae, vuelve del mar a los pocos segundos; pierden si caen los dos a la vez.
- **Campaña entre dos:** los mismos nueve niveles y sus jefes, en equipo, en una sala o con los celulares como control. Después de cada nivel se turnan para elegir el poder, que es para los dos.
- **VS:** monstruo contra monstruo, en los mismos dos lugares, al mejor de tres rondas de dos minutos. Los dos salen frente a frente en un lugar despejado de la ciudad, y una flecha señala al rival cuando no se ve.
  - Tres golpes seguidos hacen COMBO: el tercero pega más y aturde. Un golpe o un pisotón corta el especial del rival, el pisotón frena un golpe a medias, y dos golpes a la vez chocan.
  - Pegar carga la furia y el rayo; derribar edificios también, y cura.
  - Cada especial le hace algo distinto al rival: el fuego lo prende, el vapor le roba furia, la lava lo quema y deja charcos, los tentáculos lo jalan, la descarga lo interrumpe, la embestida lo avienta y el hielo lo frena hasta congelarlo (el siguiente golpe rompe el hielo y pega más). Los seis de parodia tienen el suyo: Sol quema más mientras más dura, Al home termina en un batazo que lo manda lejos, Reformas lo deja sin especial un momento, Golf rebota y empuja, Invierno lo congela y de cerca lo lanza, y Cohete lo empuja y deja correr mientras quema.

- **Celular como control:** la tele es la pantalla y cada celular es un control, sin comprar controles. En la tele (o en la computadora conectada a ella, o en un iPhone duplicado con AirPlay) abre el juego, entra a CON AMIGOS y CELULAR COMO CONTROL: aparece un código QR y un código de 5 letras. Cada quien escanea el QR con la cámara de su celular, o abre `andres-dlt.github.io/aplasta-ciudad/c` y escribe el código. El primero es J1 y el segundo J2; con uno se juegan los modos de un jugador y con dos, 2 Jugadores o VS. Un tercero espera turno y entra solo cuando hay lugar. En los menús el celular es un control remoto (flechas, OK y Atrás) y en la partida tiene una palanca, GOLPE, PISOTÓN, el especial de tu monstruo, RAYO (brilla cuando está listo) y PAUSA; deslizar el dedo en el espacio libre gira la cámara, y el celular vibra con los golpes (en Android). Si un celular se desconecta, la partida se pausa y su lugar lo espera. Para abrir la tele directo en este modo: `?tele=1`.
- **Sala en línea:** dos jugadores, cada uno en su teléfono (o computadora). Uno elige CON AMIGOS, SALA EN LÍNEA y CREAR SALA, y comparte el link (o el código de 5 letras); el otro abre el link, o entra con UNIRME CON CÓDIGO. Juegan juntos contra la ciudad o en VS, cada quien con su monstruo y su cámara.

Cómo funciona el modo en línea: los dos teléfonos se encuentran en el servidor del juego (un canal de Supabase Realtime con el código de la sala, en el mismo proyecto de los récords; no guarda nada) y desde ahí abren una conexión directa WebRTC entre ellos. Si la red no deja abrir la conexión directa, o se corta a media partida (un teléfono que pasa de Wi-Fi a datos), la partida sigue por el servidor, un poco más lento, y regresa a la directa cuando vuelve. Si el servidor no responde, la sala se abre por dos brokers MQTT públicos de reserva (HiveMQ y EMQX); si se queda callado a media partida, la partida sigue por ellos mientras el juego abre otra conexión. Si a un teléfono le entra una llamada, su dueño cambia de app o se queda sin señal, el otro lo espera y la partida sigue donde iba: 20 segundos, o un minuto si avisó que pausó. La pantalla dice cuánto falta. Los dos juegos tienen que ser de la misma versión (`NET_V`): si no, cada quien lee quién tiene que actualizar. Cada teléfono corre el juego completo con las teclas de los dos jugadores, paso a paso: un paso solo avanza cuando llegaron las teclas de ambos, y las matemáticas que el navegador puede redondear distinto (seno, coseno, exponencial) se cambian durante el paso por unas exactas (`detmath.js`), para que el iPhone y el Android calculen lo mismo bit por bit. Cuántos pasos de adelanto lleva cada quien sigue a la conexión durante toda la partida. Cada dos segundos los dos comparan una huella del juego. Lo que se manda por los brokers (las teclas y el código de la sala) es visible para quien escuche ese tema; no se manda nada personal.

AirPlay y el cable HDMI solo deciden en qué pantalla se ve el juego; quién lo controla se elige en CON AMIGOS. Para jugar solo en la tele basta con duplicar el teléfono. Para jugar de dos, la pantalla que se duplica muestra el código y otros dos celulares son los controles. Cada cámara sigue sola a su monstruo, y una luz de color sobre cada monstruo ayuda a encontrar al otro.

| Control | Acción |
|---|---|
| W A S D | caminar |
| Flechas, o arrastrar con el mouse | girar la cámara |
| J | golpe |
| Espacio | pisotón |
| K (mantenida) | ataque especial: fuego, vapor, lava o tentáculos |
| L | rayo, cuando está cargado |
| P o Esc | pausa |
| M | sonido |
| V | calmar el temblor de cámara |
| R | reiniciar en la misma ciudad |
| N | otra ciudad (en el menú y al terminar) |
| T (en el menú) | empezar de noche o al atardecer |
| ↑ ↓, ← →, Enter, Esc (en los menús) | elegir, cambiar, aceptar, volver |

También se juega con un control de Xbox o PlayStation (stick izquierdo para caminar, derecho para la cámara, A golpe, B pisotón, X o gatillo derecho el especial, LB o gatillo izquierdo rayo, Start juega y pausa; en los menús la cruceta o el stick eligen, A acepta y B vuelve) y en el teléfono, con una palanca en pantalla y botones de golpe, pisotón, especial y rayo; en los menús basta tocar la opción, y arrastrar el dedo gira la cámara. El control y el teléfono vibran con cada golpe, cada paso y cada derrumbe, con patrones distintos para los derrumbes grandes, la alerta y la llegada del jefe (V también calma la vibración; el iPhone no permite vibrar desde una página web).

- Cada edificio se rompe pedazo a pedazo según su material: la madera arde y pasa el fuego a la siguiente, el ladrillo aguanta varios golpes y el vidrio estalla.
- **El fuego se propaga:** un edificio en llamas calienta a los que tiene al otro lado de la calle, y el que junta suficiente calor prende en la pared que da al fuego y arde hacia arriba. Una calle angosta lo pasa en segundos y una avenida ancha casi nunca. La lluvia de Londres y de la Ciudad de México y la nieve de Nueva York lo frenan, el viento del desierto de El Cairo lo aviva y la tormenta sorpresa casi lo apaga. Cada edificio que arde echa una columna de humo espeso que se dobla con el viento de su ciudad; de noche el pie del humo brilla y el fuego deja manchas de luz naranja en las calles de alrededor.
- El ejército responde con soldados, tanques (el obús se avisa con una marca roja en el suelo) y helicópteros, que solo caen con el ataque especial o el rayo.
- **Alerta:** mientras más ciudad cae, más sube la alerta (de una a cinco estrellas bajo el reloj). Con cada nivel el ejército llega más seguido y pega más fuerte. Desde la alerta 3 pasan cazas: una línea roja marca su ruta y luego sueltan una fila de bombas sobre ella. No se pueden derribar, hay que salirse de la línea.
- **Los jefes:** Centinela, Centinela MK-II, Martillo, Acorazado y Titán de Acero, robots originales hechos de bloques. Golpean el suelo frente a ellos (círculo rojo; después se quedan atorados un momento, que es cuando más conviene pegarles), disparan misiles desde los hombros (círculos rojos pequeños) y, desde el tercero, un láser que barre la calle marcada en rojo. Mientras dura el duelo el reloj se detiene y no llegan tropas nuevas.
- **Los poderes de la campaña:** Piel gruesa (+30 % de vida), Puños de roca (+50 % de daño al golpear), Terremoto (pisotón más amplio y más seguido), Núcleo radiante (el rayo carga 60 % más rápido), Sangre caliente (empiezas con la furia llena y ganas más), Escamas de acero (25 % menos daño), Regeneración (recuperas vida poco a poco) y Rugido sísmico (cada rugido derriba soldados y frena a los tanques cercanos).
- **La gente:** hasta cien personas en la calle ven venir al monstruo, lo graban, gritan y corren; salen de los edificios que golpeas y de los coches que vas a pisar. Nadie sale herido. También hay perros que ladran, parvadas de palomas y patrullas con sirena.
- **El combo:** una sola barra y ocho niveles, de ×1 a ×8. Sube con lo que tiras, se vacía si te detienes y cada nivel cuesta más que el anterior; un golpe fuerte del ejército te baja uno. En ×8 entras en **Modo Titán**: ocho segundos gigante, con más fuerza y más alcance, aplastas los edificios al caminar y el combo no baja.
- **Recta final:** en los últimos 30 segundos, o al pasar del 80 % de la meta, la ciudad se vuelve frágil. Cada edificio que cae se lleva a los más débiles de junto, casi no te curas y el ejército va con todo.
- **Última furia:** la primera vez que te quedas sin vida tienes seis segundos, con el rayo cargado, para tirar 10 edificios o un monumento (contra un jefe, golpearlo). Si lo logras te levantas con 25 % de vida. En dos jugadores no hace falta: el que cae vuelve del mar.
- **Misiones:** cada 30 segundos sale una, corta y según lo que hay en esa ciudad y en ese momento: tirar un monumento con su nombre, aplastar cinco coches, destruir un tanque o que no te peguen en 12 segundos. Una flecha dice a dónde ir y el premio llega al cumplirla: vida, el rayo lleno o diez segundos más. Fallarla no quita nada.
- **La sorpresa:** antes del primer minuto pasa algo que no esperas, una vez por partida y sin repetirse hasta que salieron las ocho: tormenta eléctrica, apagón, un tren en fuga, una pipa de gasolina, meteoritos, otro monstruo que llega a pelear, la hora pico o una piñata gigante. En una sala es la misma para los dos, el reto diario tiene la suya y el reto de un amigo trae la que le tocó a él.
- Golpear y pisar llena la furia, que gasta el ataque especial. Derribar un edificio entero cura un poco.
- Derribar edificios carga el rayo: cuando la barra está llena, el monstruo lanza un rayo del color de su especie que arrasa toda la calle que tiene enfrente, con edificios, tanques y helicópteros, y deja una marca quemada en el suelo.
- Los edificios se derrumban con trozos grandes, polvo y una sacudida de cámara que crece con su tamaño, un estruendo grave, el crujido de la estructura y escombros que siguen cayendo un rato.
- **Se desploman por partes:** lo que queda sin apoyo no desaparece. Sigue en pie un instante y baja piso por piso, primero el que está justo encima del golpe y luego cada uno de los de arriba, más rápido en las torres altas. Cada piso cae entero, se inclina y se sale un poco de su edificio, más mientras más alto estaba. Al pegar en el suelo, los pedazos grandes se rompen en dos o tres que rebotan, y los escombros se amontonan donde caen y ruedan por el montón cuando ya está alto. Solo cambia cómo se ve: los puntos y el avance de la ciudad cuentan en el momento del golpe, como antes, así que una partida en línea sigue igual en los dos teléfonos.
- **Ciudades reales:** en MODO se elige la ciudad por su nombre, o una al azar. Por dentro cada partida tiene un número, que no se ve en el juego y solo se usa con `?seed=` para pruebas: cada número abre una de las nueve ciudades (el 1 sigue siendo la ciudad inventada de la primera versión), y cada ciudad tiene además el suyo: el año de algo suyo (1810 la Ciudad de México, 1776 Nueva York, 1964 Tokio, 1889 París, 1565 Río, 2560 El Cairo, 1542 Guadalajara, 1859 Londres y 753 Roma). Las ciudades reales están dibujadas a partir de su mapa, con sus monumentos en sus coordenadas y a su altura real; los monumentos se caen enteros cuando los golpeas, cada uno con su aviso, y el monstruo puede recorrer todo el mapa.
- **Clima y hora de cada ciudad:** Tokio se juega de noche, Londres con lluvia y niebla, El Cairo en una tormenta de arena, Nueva York con nieve, la Ciudad de México con su aguacero de la tarde, Guadalajara con las flores de las jacarandas, Río a mediodía, Roma en una tarde dorada y París al atardecer. El sol y la luna están donde estarían de verdad: cada ciudad tiene su latitud, la temporada de su clima y su hora, así que en Río el sol del mediodía cae casi encima, en París y en Roma baja largo por el poniente, y en toda ciudad la partida avanza hacia la noche con el sol hundiéndose, las sombras alargándose y luego apagándose al anochecer, hasta que sale la luna llena por el oriente con sombras suaves y azules. Las nubes de Londres, el aguacero de la Ciudad de México, la nieve y la arena las suavizan. La lluvia, la nieve, la arena y las flores se dibujan sobre la imagen, así que cuestan lo mismo en cualquier celular y no cambian la partida; en AJUSTES › Clima se pueden quitar (la hora y el cielo de la ciudad se quedan). El cielo NOCHE del menú sigue llevando cualquier ciudad a la noche.
  - **Ciudad de México (número 1810, el año en que empezó la Independencia):** Paseo de la Reforma desde la Estela de Luz, en la entrada de Chapultepec, hasta el Ángel de la Independencia, con la glorieta de la Diana en medio. Las glorietas, los monumentos y las torres (Chapultepec Uno, Torre Mayor, Torre BBVA con sus jardines cada pocos pisos, Torre Reforma con la casona de enfrente, el St. Regis, Torre Diana, HSBC, el edificio del IMSS) están en sus coordenadas reales; Reforma tiene sus carriles centrales, sus dos camellones con árboles, bancas y esculturas, sus laterales y banquetas, y por ella pasa el Metrobús de dos pisos. Las calles de la colonia Cuauhtémoc y de la colonia Juárez, y los edificios comunes entre ellas, siguen el patrón de esas colonias pero no están medidos uno por uno. Al fondo se ven el Castillo de Chapultepec al poniente y el Popocatépetl y el Iztaccíhuatl al sureste. Escala: una unidad del juego son 5.6 m.
  - **Nueva York (número 1776):** Midtown de la calle 33 a la 47, de la Sexta Avenida a la Tercera, sobre la cuadrícula del plan de 1811 (calles de 60 pies, la 34 y la 42 de 100; manzanas de 200 pies; avenidas a 920 pies, con Madison y Lexington en medio). El Empire State con sus retranqueos y su mástil, el edificio Chrysler con su corona de acero y sus águilas, la estación Grand Central y el viaducto de Park Avenue, el MetLife, el Helmsley con Park Avenue pasando por sus arcos, el One Vanderbilt, el One Grand Central Place, el Chanin, el Socony-Mobil, el 500 Fifth, el edificio Grace con su fachada curva, la Torre Bank of America, la Biblioteca Pública con sus leones Paciencia y Fortaleza y Bryant Park detrás, la Biblioteca Morgan, Lord & Taylor, B. Altman y Macy's en Herald Square, con Broadway en diagonal. Taxis amarillos, autobuses azul y blanco, entradas del metro, chimeneas de vapor y tinacos de madera en las azoteas. Los edificios comunes siguen el patrón de cada zona (torres en las avenidas y en la 42, edificios bajos a media cuadra, casas de piedra rojiza en Murray Hill) sin estar medidos uno por uno. Al fondo, el resto de Manhattan con el Rockefeller Center, las torres de la calle 57, la ONU, Hudson Yards y el One World Trade Center al final de las avenidas. Escala: una unidad del juego son 6.25 m.
  - **Tokio (número 1964, el año de sus Juegos Olímpicos):** Shibuya alrededor del cruce *scramble*: la estación, las vías de la línea Yamanote con sus trenes verdes, la plaza de Hachikō con su estatua y la Moyai, el Shibuya Scramble Square con Shibuya Sky en la azotea, el Hikarie, el Stream, el Fukuras, Mark City subiendo por Dōgenzaka, el 109 en la horquilla de Dōgenzaka y Bunkamura-dori, el QFRONT y el MAGNET con sus pantallas, los dos Seibu, Parco, la Cerulean Tower y el Sakura Stage, con la autopista metropolitana sobre sus columnas encima de la avenida 246 (cada tramo se cae cuando le tiras las columnas). Center Gai, Inokashira-dori, Kōen-dori y Meiji-dori, y en las calles taxis azul oscuro y anuncios verticales en las fachadas. Los edificios comunes llenan el terreno entre las calles con el patrón de Udagawachō, Dōgenzaka y Sakuragaokachō, sin estar medidos uno por uno. Al fondo, en su dirección real, las torres de Shinjuku al norte, Roppongi, la Torre de Tokio y el Skytree al este, y el monte Fuji al oeste-suroeste. Escala: una unidad del juego son 6.25 m.
  - **París (número 1889, el año en que se inauguró la torre):** la Torre Eiffel con sus cuatro patas, el primer y segundo piso y la aguja (sus pisos se caen cuando le tiras la mitad de las patas), sobre el eje que va del Trocadero al Campo de Marte: el Palacio de Chaillot con sus dos alas, los jardines y el estanque de la fuente de Varsovia con sus chorros, el Sena con sus muelles y los bateaux-mouches, el puente de Iéna con sus cuatro guerreros a caballo, el Campo de Marte con sus céspedes y filas de árboles, el Museo del Quai Branly con sus cajas de colores, las avenidas de Suffren y La Bourdonnais, y el viaducto de la línea 6 del Metro sobre el bulevar de Grenelle. Los edificios de Haussmann, con sus techos de zinc y balcones, siguen el patrón de los distritos 7, 15 y 16 sin estar medidos uno por uno. Al fondo, en su dirección real, el Arco del Triunfo, los Inválidos, la torre Montparnasse, La Défensa al final del eje, el Front de Seine y el Sacré-Cœur. Escala: una unidad del juego son 8.3 m.
  - **Río de Janeiro (número 1565, el año de su fundación):** Copacabana alrededor del Copacabana Palace: el monstruo sale del mar, cruza la arena con sus sombrillas, puestos de salvavidas y redes de voleibol, y llega a la avenida Atlántica con sus dos carriles, su camellón de palmeras y el paseo con las olas blancas y negras de Burle Marx. Detrás, los edificios de departamentos de diez a doce pisos con sus balcones, la avenida Nossa Senhora de Copacabana y las calles de atrás, y al fondo el morro con las casitas de colores de la favela, que también se puede derribar (cuenta menos que los edificios para la meta). En su dirección real se ven el Pan de Azúcar y el morro da Urca al final de la playa, el morro do Leme y el Corcovado con el Cristo Redentor. Escala: una unidad del juego son 6.25 m.
  - **El Cairo (número 2560, cerca del año antes de nuestra era en que se terminó la Gran Pirámide):** la meseta de Guiza con las pirámides de Keops, Kefrén (con su punta todavía cubierta de piedra blanca) y Micerino en sus coordenadas, a su tamaño y alineadas a los puntos cardinales, las pirámides de las reinas, los campos de mastabas, la calzada y el templo del valle de Kefrén, y la Esfinge en su hondonada mirando al este. Al pie de la meseta, el pueblo de Nazlet el-Samman con sus casas de ladrillo y las varillas de acero en las azoteas esperando el siguiente piso, con camellos, autobuses de turistas y palmeras. Las pirámides cuentan menos que las casas para la meta. Al fondo, las dunas del desierto y, en su dirección real, la Torre de El Cairo. Escala: una unidad del juego son 7.7 m.
- **La ciudad:** 63 edificios en 20 manzanas, entre casas, tiendas con toldo y letrero, casas en hilera, departamentos con balcones, oficinas en L, bodegas, torres de ladrillo y de cristal, rascacielos escalonados, una iglesia con campanario y la torre del puerto. En las calles hay árboles, coches estacionados y coches que huyen al ver al monstruo, semáforos, hidrantes que revientan en un chorro de agua, paradas de autobús, bancas, pasos de cebra y una fuente en la plaza; alrededor, un anillo de parques y, más allá, el resto de la ciudad con sus rascacielos. Todo se puede pisar, golpear, quemar o volar en pedazos.
- Los techos tienen detalle: tejados de dos aguas y chimeneas en las casas, tanques de agua y equipos de aire en los edificios de ladrillo, tragaluces y letreros de neón en las bodegas, y mástiles con luz roja en las torres. Todo se rompe con el bloque que lo sostiene.
- El monstruo se siente pesado: el cuerpo se hunde en cada paso, el golpe empuja todo el cuerpo hacia adelante y rebota con lo que pega, y la cámara da un tirón con cada pisada, golpe y derrumbe.
- El cielo pasa de atardecer a noche y, al final, casi solo alumbran tus incendios, que tiñen de naranja la calle; de noche los helicópteros te buscan con reflectores.
- De noche se encienden las farolas, que el monstruo tumba a su paso, y las ventanas de un edificio golpeado parpadean y se apagan; mientras más ciudad cae, más cuadras se quedan sin luz.
- La música chiptune se acelera en el último minuto, aprieta contra los jefes y baja un momento bajo los golpes grandes; en los menús suena suave.
- **El sonido:** cada monstruo tiene su propio rugido, sus pisadas y el sonido de su especial (llama, vapor, lava, agua, electricidad, el zumbido del escarabajo, aire helado). Los golpes, derrumbes y explosiones tienen capas (el crujido, el golpe grave, los escombros que siguen cayendo) y un eco de ciudad. Lo que pasa lejos se oye más bajo y apagado, y a la izquierda o a la derecha según dónde está; en dos jugadores, lo que pasa junto al jugador 1 suena a la izquierda y junto al jugador 2 a la derecha. Se oyen los coches aplastados (a veces con su alarma), los cláxones, los árboles, los hidrantes, el viento, una sirena lejana y el fuego que crece con los incendios.
- **Niveles:** cada monstruo sube del 1 al 10 con las partidas que juega, ganes o pierdas, y se le nota en el cuerpo: picos en los hombros, cristales en la espalda, brazaletes de energía, cuernos, marcas que brillan, chispas, un aro de luz y, en el 10, todo de oro. Es solo cómo se ve: no cambia la vida, la fuerza ni la velocidad, así que no da ventaja en una sala ni en los récords. En una sala, cada quien ve el nivel del monstruo del otro.
- **Evolución:** cada partida le da ADN al monstruo que jugaste, uno por cada diez puntos de nivel (quien ya tenía niveles ya tiene ADN). Desde la pantalla del monstruo, **Evolucionar** lo gasta en sus tres poderes, cada uno en tres pasos: **Golpe** (+8 % de daño con golpes y +4 % de alcance del pisotón por paso), **Especial** (gasta 8 % menos furia y la llena 6 % más rápido por paso) y **Piel** (+7 % de vida por paso), por 15, 30 y 50 de ADN; y en cinco aspectos de color (Sombra, Arrecife, Glaciar, Magma y Espectro, de 20 a 60), que se compran una vez y se ponen o quitan cuando quieras. Gastar ADN no baja el nivel. Los poderes cuentan en las partidas de un jugador (campaña, contrarreloj y libre), no en el reto diario, que es igual para todos ese día, ni con amigos. Los aspectos son solo cómo se ve; en una sala cada quien ve el del otro. Los personajes de parodia mejoran sus poderes, pero conservan sus colores. La portada avisa cuando tu monstruo tiene ADN para algo nuevo. Se guarda en el navegador.
- **La meta:** la tarjeta del final muestra una sola, la que quedó más cerca: lo que faltó de la ciudad, los puntos para alcanzar tu récord o al siguiente de la tabla mundial, o lo que falta para el próximo nivel.
- Tus 5 mejores puntajes de cada modo se guardan en tu navegador, con la fecha, la ciudad y el porcentaje destruido. Los que hiciste con el combo de antes siguen ahí, aparte.
- **Reta a un amigo:** al terminar una partida, MANDAR RETO comparte un enlace. Quien lo abre juega la misma ciudad y el mismo modo con tu puntaje a superar, cuando quiera.
- **Racha:** cada día que juegas el reto diario suma uno. Perdona un día por semana; si faltas más, empieza de nuevo.
- **Récords mundiales:** una tabla para todos los que juegan, por modo (campaña, contrarreloj, libre y el reto de hoy) y por monstruo, con el top y tu puesto. Entra quien quiera: basta escribir un nombre, sin cuenta, correo ni datos personales, y ese aparato lo recuerda para los siguientes récords. Si rompes un récord sin nombre, el juego te ofrece ponerlo y lo sube después. Sin conexión, o si la tabla no responde, el juego sigue igual y envía la partida más tarde. Además de la tabla de siempre, cada partida de campaña, contrarreloj o libre entra a la tabla de **su ciudad** y a la de **esta semana** (de lunes a domingo, en hora UTC), que empieza vacía cada lunes; en Récords se eligen con «De siempre» o «Esta semana» y la ciudad, y al terminar una partida la hoja abre en la ciudad que jugaste. Una ciudad nueva tiene su tabla desde que llega al juego.
- **El primer minuto:** quien abre el juego por primera vez juega un comienzo guiado, una cosa a la vez: caminar, girar la cámara, golpear, el pisotón, el especial de su monstruo, derribar un edificio entero y el rayo. Cada paso se cumple haciéndolo, con las palabras de lo que usa (teclado, control, botones táctiles o el celular en la tele); una flecha marca el edificio al que ir y, en el teléfono, brilla el botón del paso. Mientras dura, el reloj y el ejército esperan. Se salta con «Saltar», con Enter en el teclado o desde la pausa, y AJUSTES › Repetir el tutorial lo vuelve a poner. Es de un jugador; no sale en línea ni en dos jugadores.
- **Postales:** cada monumento que derribas se guarda como una postal, con la imagen del momento en que cayó, el día y el monstruo. En el menú, el ícono de Postales (aparece con la primera) muestra las de cada ciudad, las que faltan con su nombre y los logros: tu primera postal de una ciudad, la mitad de sus postales (en las que tienen tres o más) y todas, y dos para el mundo: una postal de cada ciudad y todas las postales. La lista de cada ciudad sale de la ciudad misma al jugarla, así que un monumento nuevo en un mapa aparece solo. Se guarda en el navegador (las imágenes en IndexedDB).
- **Modo foto:** en la pausa, Modo foto (o la tecla F) deja el destrozo quieto y suelta la cámara: con un dedo giras, con dos acercas y mueves; con el ratón arrastras (clic derecho para mover) y la rueda acerca; con el teclado WASD, Q y E, las flechas, + y -; con el control, los dos sticks, RB y LB. Siete filtros (Normal, Vivo, Cine con barras, Blanco y negro, Foto antigua, Atardecer y Noche fría), el monstruo dentro o fuera, tres lentes y el nombre del juego en una esquina, que se puede quitar. Con el teléfono parado la foto sale vertical. La foto se guarda con la misma calidad de la pantalla: en el teléfono se abre su hoja de compartir (de ahí se guarda en Fotos o se manda), en la computadora se descarga. No está en las salas en línea, donde la partida del otro sigue.
- Se puede instalar en la pantalla de inicio del teléfono o en la computadora, y después se juega sin internet. AJUSTES › Instalar el juego explica cómo hacerlo en el navegador que usas (o abre el botón de instalar donde el navegador lo ofrece), dice si ya está listo para jugar sin conexión y qué modos necesitan internet (en línea, tele con celulares y récords mundiales; sin conexión, esos modos lo avisan en vez de quedarse esperando). Con internet, el juego siempre pide los archivos al servidor primero, así que una versión nueva se carga sola la siguiente vez que lo abres.
- En el teléfono se ve a la resolución real de la pantalla (3x en iPhone) y baja la calidad sola solo si el teléfono no alcanza, para volver a subirla cuando puede. Las letras y el marcador siempre se dibujan al tamaño de la pantalla.
- Con el teléfono en horizontal, la imagen llena la pantalla de orilla a orilla, también detrás del notch, y el marcador y los botones se quedan dentro de la zona segura. Los botones táctiles son más chicos y van en las esquinas. En vertical, un aviso sugiere girar el teléfono.
- AJUSTES tiene PANTALLA COMPLETA: en Android y en la computadora la activa (y en el teléfono la deja en horizontal); en iPhone explica cómo agregar el juego a la pantalla de inicio, que es la forma de verlo sin barras en Safari.

## Cómo está hecho

- **Todo se dibuja en código.** No hay imágenes ni modelos externos: la ciudad, el monstruo y los vehículos son bloques con materiales procedurales, y el sonido y la música se sintetizan con Web Audio. Las únicas piezas de fuera son dos tipografías libres en `fonts/` (Patrick Hand, OFL, y Permanent Marker, Apache 2.0) para los textos a mano.
- **El look de acuarela** (`style.js`): luz por píxel con sombras del sol pintadas en azul y violeta, colores que varían como pigmento, y una última pasada sobre toda la imagen que ondula un poco los bordes, junta el color en el borde de cada mancha, deja ver el papel y traza líneas a lápiz. Se dibuja a la resolución de la pantalla (hasta 1920×1080) y, si el aparato no alcanza, baja sola la resolución para seguir fluido.
- **Menús y textos pintados** (`paint-ui.js`): papel con bordes de tinta y letra a mano, también a resolución completa.
- **El look PS1 original** sigue disponible con `?style=ps1`: vértices pegados a una rejilla de 384×216, texturas afines, 24 niveles de color con tramado 4×4 y fuente de píxeles. Hay más estilos de prueba en `style.js` (`?style=toon`, `voxel`, `lowpoly`, `cine`, `toy`, `comic`, `synth`, `film`, `pastel`).
- **Fluido en el celular** (`city.js`, `props.js`): el mapa se parte en cuadros y cada cuadro dibuja sus bloques y las piezas de sus techos por separado, así el GPU se salta los que la cámara no ve. En cada cuadro solo se dibujan los bloques con una cara al aire (los de adentro de un edificio esperan a que caiga un vecino), y cada cambio manda al GPU solo la parte que cambió. Los detalles finos de las fachadas no se dibujan lejos de la cámara ni en el mapa de sombras, y un aparato lento redibuja las sombras cada dos cuadros. `?perf=1` muestra en una esquina los cuadros por segundo, lo que tarda cada uno, las llamadas de dibujo y los triángulos.
- **Efectos:** fuego, explosiones, humo, polvo, chispas y agua son sprites de un atlas que se dibuja en código al arrancar. Hasta ocho luces (incendios, el aliento, explosiones) iluminan la ciudad.
- **Simulación de paso fijo** de 1/60 s con un generador pseudoaleatorio con semilla: con las mismas entradas, la partida se repite igual. El número de la ciudad es esa semilla y también reordena las manzanas.
- **Ajuste:** todos los valores (daño, tiempos, cámara, ejército) están en `config.js`, cada uno con mínimo, máximo y paso.
- **Para jugar por primera vez:** al empezar una partida sale un consejo a la vez (caminar y golpe; pisotón y especial; el rayo y la pausa), no todas las teclas juntas. Después de tres partidas solo queda el primero unos segundos.
- **Celular como control** (`tele.js`, `sala.js`, `c/`): la tele y los celulares se encuentran en el mismo servidor del modo en línea y abren una conexión WebRTC directa con cada celular (si no se puede, siguen por el servidor). La tele corre el juego como siempre y cada celular es un control más: manda qué botones tiene apretados y los toques rápidos, y la tele le dice qué pantalla mostrar (remoto o control), con qué monstruo juega y cuándo vibrar. El código QR lo dibuja `vendor/qrcode.js` (qrcode-generator de Kazuhiko Arase, MIT).
- **Ganchos para pruebas automatizadas** en `index.html`: `window.game`, y los parámetros `?scene=`, `?seed=`, `?mode=`, `?monster=` (reptil, cangrejo, golem, pulpo, ala, escarabajo, gorila), `?night=1`, `?level=` (nivel de la campaña, con `?mode=campaign`), `?perks=` (poderes separados por comas), `?evento=` (tormenta, apagon, tren, pipa, meteoros, rival, trafico, pinata o no), `?regla=` (vidrio, luna, rayos, titan, coches, fuego, prisa, meteoros; con `?manual=1`) y `?manual=1`; `?touch=1` muestra los controles táctiles y `?poster=1` quita el HUD para una imagen limpia. En línea: `?sala=` entra a una sala, `?rt=` y `?broker=` cambian el servidor de salas y los de reserva (para probar con unos locales), `?p2p=0` juega solo por el servidor, `?delay=` fija el retraso en pasos y `?debug=1` muestra el paso, el retraso y la conexión. Tele: `?tele=1` abre la tele, `?code=` fija su código (pruebas) y `c/?s=` entra con un código.

| Archivo | Qué contiene |
|---|---|
| `index.html` | bucle del juego, escenas y entrada |
| `game.js` | monstruo, ronda, puntaje, cámara y pantallas |
| `city.js` | ciudad, bloques, fuego y escombros |
| `army.js` | soldados, tanques, helicópteros y depósitos de combustible |
| `emocion.js` | los picos de la partida: el combo y el Modo Titán, la recta final y la última furia |
| `misiones.js` | las misiones cortas, una a la vez, y su premio |
| `sorpresas.js` | la sorpresa de cada partida: la baraja de ocho y lo que hace cada una |
| `campaign.js` | campaña, alerta, cazas, jefes, poderes y sus pantallas |
| `reto.js` | retar a un amigo: el enlace con la ciudad, el modo y el puntaje a superar |
| `reglas.js` | la regla de cada día del reto diario |
| `racha.js` | la racha del reto diario, con su día libre por semana |
| `ganar.js` | los monstruos que se ganan con los jefes de la campaña |
| `nivel.js` | el nivel de cada monstruo, lo que le sale en el cuerpo y la meta más cercana al terminar |
| `props.js` | lo que hay en techos y fachadas: tejados, tanques de agua, antenas, letreros, toldos, balcones |
| `cities.js` | las ciudades reales: sus nombres, los números que hay detrás y las herramientas para armar una ciudad desde su mapa |
| `map-cdmx.js` | la Ciudad de México: Reforma, sus glorietas, monumentos y torres en sus coordenadas, y de dónde salen esos datos |
| `map-tokyo.js` | Tokio: Shibuya, sus calles en polilíneas, las torres y monumentos en sus coordenadas, y de dónde salen esos datos |
| `map-paris.js` | París: la Torre Eiffel y su eje, el Sena, el Trocadero y el Campo de Marte, y de dónde salen esos datos |
| `map-rio.js` | Río de Janeiro: Copacabana, la playa, la avenida Atlántica y el morro con la favela |
| `map-cairo.js` | El Cairo: la meseta de Guiza, sus pirámides, la Esfinge y el pueblo al pie |
| `map-gdl.js` | Guadalajara: la Catedral, la cruz de plazas, el Teatro Degollado y la Plaza Tapatía hasta el Hospicio Cabañas |
| `map-london.js` | Londres: el Big Ben, el Palacio de Westminster, la Abadía, el Támesis y el London Eye |
| `map-rome.js` | Roma: el Coliseo, el Arco de Constantino, los Foros Imperiales hasta el Vittoriano y el Palatino |
| `clima.js` | el clima y la hora de cada ciudad real: su cielo, su niebla y la lluvia, la nieve, la arena o las flores sobre la imagen |
| `map-nyc.js` | Nueva York: Midtown sobre la cuadrícula de Manhattan, sus rascacielos y monumentos en sus coordenadas, y de dónde salen esos datos |
| `detalle.js` | el detalle de las ciudades reales: torres escalonadas, escaparates, cornisas, escaleras de incendio, letreros, balcones y lo que hay en los techos |
| `perf.js` | `?perf=1`: la línea de rendimiento para medir en un celular |
| `street.js` | la calle: árboles, coches, semáforos, hidrantes, paradas, bancas, la fuente y el horizonte lejano |
| `gente.js` | la gente, los perros y las palomas: ven al monstruo, gritan y corren; solo se ven y se oyen, nunca cambian la partida |
| `abilities.js` | lo propio de Ala Relámpago, Escarabajo Titán y Gorila Glaciar |
| `players.js` | dos jugadores en pantalla dividida y el modo VS |
| `net.js` | el modo en línea: salas, conexión entre los dos navegadores y el juego paso a paso |
| `tele.js` | el celular como control: la sala de la tele, su código QR y cada celular como un control |
| `sala.js` | la conexión de una tele con varios celulares |
| `servidor.js` | por dónde se encuentran los teléfonos: el servidor del juego y los de reserva |
| `c/index.html` | el control en el celular: remoto en los menús, palanca y botones en la partida |
| `detmath.js` | seno, coseno, exponencial y demás, exactos en cualquier navegador, para el modo en línea |
| `menu.js` | los menús: título, listas de modos y monstruos, ajustes, pausa y fin de ronda, con teclado, control, mouse y tacto |
| `ps1.js` | shaders y materiales de todos los estilos, luces y cielo |
| `style.js` | los estilos: acuarela (el de siempre) y los demás, sombras, resolución y la pasada final sobre la imagen |
| `paint-ui.js` | menús y textos pintados del estilo acuarela |
| `fx.js` | atlas de sprites, partículas, luces de los incendios y efectos |
| `models.js`, `font.js` | modelos de las figuras y fuente de píxeles |
| `monsters.js` | los siete monstruos jugables: modelos, valores y animaciones propias |
| `mods.js` | los mods: seis personajes de parodia que se activan en Ajustes, con su figura y su especial |
| `pruebas/` | la especificación del juego como pruebas automáticas (`cd pruebas && npm install && npx playwright install chromium && npm test`) |
| `audio.js` | todo el sonido: efectos, voces de los monstruos, ambiente, eco, volumen de música y efectos |
| `voces.js` | los gritos, la multitud, la calle en calma, el silbato del oficial y los ladridos, hechos con fórmulas |
| `ruidos.js` | los ruidos de las cosas: disparos, cohetes, coches, claxon, vidrio, concreto, explosiones y motores |
| `motores.js` | los motores y sirenas que siguen a los helicópteros, tanques y coches que tienes cerca |
| `music.js` | música chiptune |
| `pads.js` | control de consola y controles táctiles |
| `records.js` | los récords mundiales: el nombre del jugador, envío de partidas y la tabla |
| `supabase/records.sql` | la base de datos de los récords mundiales y las revisiones del servidor |
| `supabase/lugares.sql` | las tablas por ciudad y por semana, junto a la mundial |
| `evolucion.js` | el ADN de cada monstruo, sus poderes y sus aspectos |
| `cuenta.js`, `supabase/conteo.sql` | cuánto se juega, sumado en totales por día y sin saber quién; se apaga en la página de privacidad |
| `config.js` | valores de ajuste |
| `sw.js`, `manifest.webmanifest`, `icons/` | instalación y juego sin internet: guarda todo lo que nombra `index.html`, y con conexión siempre pregunta primero al servidor |
| `privacidad.html` | qué se guarda, dónde y cómo borrarlo, en español e inglés; se abre desde Ajustes |
| `nativa.js`, `app/` | la app de iPhone y Android (Capacitor): `nativa.js` es lo que cambia dentro de la app; `app/` son los proyectos de Xcode y Android Studio |
| `instalar.js` | la pantalla para instalar el juego, si ya se juega sin internet, y el aviso de los modos que necesitan conexión |
| `tutorial.js` | el primer minuto guiado |
| `postales.js` | las postales de los monumentos y sus logros |
| `foto.js` | el modo foto: la cámara libre en la pausa, los filtros y la foto que se guarda |
| `webgpu.js` | dibuja con WebGPU donde el navegador lo tiene, con la misma imagen que WebGL (que queda de respaldo) |
| `webgpu-glsl.js` | traduce los shaders del juego (GLSL) al idioma de WebGPU (WGSL) al abrir |
| `calidad.js` | la calidad gráfica de cada aparato: cuatro niveles que siguen los cuadros por segundo, y Ajustes › Gráficos |
| `fisica.js` | la física ligera de los pedazos: chocan, se apilan, rebotan en las paredes y aplastan coches (solo se ve) |
| `texturas.js` | el cielo y las fachadas propias de cada ciudad, y las imágenes opcionales de `tex/` |
| `herramientas/texturas-ia/` | genera con IA, en tu computadora, un cielo y una fachada en acuarela para cada ciudad |
| `CLAUDE.md`, `docs/plan-graficos.md` | la guía para trabajar el repo con Claude Code y el plan de las mejoras gráficas |
| `vendor/three.js` | three.js 0.186.1, empaquetado en un solo script |
| `vendor/qrcode.js` | qrcode-generator 1.4.4 (MIT), para el código QR de la tele |

## Récords mundiales (Supabase)

La tabla vive en un proyecto gratuito de [Supabase](https://supabase.com). El juego solo conoce la dirección del proyecto y su clave pública (`SERVER` en `servidor.js`), que están hechas para ir en una página pública: las tablas no se pueden leer ni escribir directo, solo a través de cinco funciones del servidor (`ac_register`, `ac_rename`, `ac_submit`, `ac_board` y `ac_forget`, que borra al jugador que lo pide) que revisan cada nombre y cada partida antes de guardarla:

- nombre de 3 a 12 letras o números, sin groserías ni insultos (también escritos con números o letras repetidas);
- cada aparato guarda un token que la tabla solo conoce como hash;
- solo partidas de un jugador en los modos de la tabla y con un monstruo que existe;
- duración posible para el modo y un puntaje que una partida de esa duración y con ese porcentaje de ciudad destruida puede dar;
- límites de envío por jugador y por conexión, y de nombres nuevos por conexión.

Cuando cambió el combo cambiaron los puntos, así que empezó una segunda tabla: los modos que terminan en 2 (`time2`, `campaign2`…). La primera se quedó como estaba y se puede ver desde Récords; un juego sin actualizar todavía sube a ella.

Las tablas por ciudad y por semana viven al lado, en `supabase/lugares.sql`, con dos funciones más (`ac_submit_place` y `ac_board_place`) y las mismas revisiones. La ciudad va con el nombre que el juego le da (`cdmx`, `nyc`…), así que una ciudad nueva no necesita nada en el servidor. Sin ellas, el juego sigue con la tabla de siempre.

Para montarla en otro proyecto: pega `supabase/records.sql` y después `supabase/lugares.sql` en el SQL Editor y ejecútalo (se puede volver a ejecutar sin perder datos), y pon la Project URL y la Publishable key en `SERVER`. Sin esos dos valores el juego funciona igual, sin la tabla. Los proyectos gratuitos se pausan tras una semana sin uso; se reactivan desde el panel de Supabase.

## Cuánto se juega

El juego suma en el mismo servidor cuántas veces pasa algo cada día (se abrió, se jugó un modo, se terminó el tutorial). Son totales, sin saber quién: [`supabase/conteo.sql`](supabase/conteo.sql) trae la tabla y, al final, la consulta para verlos. Cada jugador lo puede apagar en la página de privacidad.

## Pruebas

`pruebas/espec.js` juega de verdad en un navegador y revisa cada requisito del juego. GitHub las corre todas con cada cambio ([`pruebas.yml`](.github/workflows/pruebas.yml)); un cambio pasa a `main`, que es lo que se publica, cuando salen bien en su rama.

`pruebas/robot.js` juega solo decenas de partidas y mide cómo se sienten: cuánto cuesta el combo, el ritmo de los derrumbes, qué tan cerca queda quien pierde y cuánto rato pasa sin nada nuevo. Sirve para comparar antes y después de un cambio con la misma vara (`node robot.js`; con `--cuida` esquiva lo que ve venir, con `--modo=campaign` juega la campaña y con `--a_la_vez=1` juega como una sola persona, con sus niveles y récords de una partida a otra).

## Ejecutarlo en local

Para una partida local, abre `index.html` en un navegador con WebGL. Para probar la instalación y la caché sin conexión, ejecuta `python -m http.server 8000 --bind 127.0.0.1` en la raíz y visita [localhost:8000](http://localhost:8000).

## App de iPhone y Android

El mismo juego dentro de [Capacitor](https://capacitorjs.com). `app/copiar.js` copia los archivos del juego a la app, así que después de cada cambio hay que correr `npm run sync` otra vez. Hace falta Node 24.

```
cd app && npm install
npm run ios       # abre el proyecto en Xcode
npm run android   # abre el proyecto en Android Studio
```

En la rama `app-movil`, GitHub arma las dos apps con cada cambio, las corre en simuladores de Android y de iPhone con toques de verdad (`pruebas/app-android.js`, `pruebas/app-iphone.js`) y deja un `.apk` de prueba en Actions › App › `aplasta-ciudad-android`. También prueba las salas con los servidores de verdad (`pruebas/salas.js`). Con `[solo android]`, `[solo iphone]` o `[solo salas]` en el mensaje del commit corre solo esa parte.

La app muestra las mismas pantallas que la web instalada; `pruebas/espec.js` (UI-1) las compara.

## Licencia

MIT, ver [LICENSE](LICENSE). Incluye [three.js](https://threejs.org) (MIT, © three.js authors) en `vendor/`; su licencia está en [`vendor/LICENSE-three.txt`](vendor/LICENSE-three.txt). El generador de código QR [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT, © 2009 Kazuhiko Arase) está en `vendor/qrcode.js` con su aviso de licencia al inicio.
