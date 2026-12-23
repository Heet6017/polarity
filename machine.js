// Polarity: the mechanism under the top, for any table size. Needs KIT and JT.
// Millimetres. y = 0 is the table surface, drawn for a top 6 mm thick with its laminate; the caller lowers the group for thicker tops.
const MACHINE = (() => {
  const { T, M, V, rng, paint, std, box, round, cyl, lathe, tube, outline, prism, plate, bar, rail, gear, join, batch, group, mesh, label } = KIT;
  const BEAM = -66, YA = -57, YB = -75, PR = 6.4, MINI = 7.6, LOW = 27, PIVOT = -120, PIN = PIVOT - 5 + JT.CRANK + JT.ROD, CR = JT.CRANK, ROD = JT.ROD, MZ = 27.4, BZ = 62, UP = V(0, 1, 0), RX = Math.PI / 2;
  const acrylic = std(0xdfeaf0, { transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });
  const wire = [0xb5202a, 0x2456a8, 0x2f8a4a, 0x1b1c1e].map(c => std(c, { roughness: 0.6 })), servoWire = [0x5b3a21, 0xb5202a, 0xd9731f].map(c => std(c, { roughness: 0.6 }));

  // ---------- printed faces, drawn once ----------
  let art = null;
  function prints() {
    if (art) return art;
    const text = (c, s, x, y, size, color, weight = 600, align = 'center') => { c.fillStyle = color; c.font = `${weight} ${size}px "Hanken Grotesk",Arial,sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y); };
    const traces = (c, w, h, n, seed, color) => {
      const r = rng(seed); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 2.4;
      for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { const d = (r() - 0.5) * 150; if (k % 2) x += d; else y += d * 0.6; c.lineTo(x, y); } c.stroke(); c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
    };
    art = {
      board: paint(1024, 368, (c, w, h) => {
        c.fillStyle = '#14573a'; c.fillRect(0, 0, w, h); traces(c, w, h, 70, 31, '#1f7a52'); c.fillStyle = '#d8a94a';
        for (let i = 0; i < 24; i++) { c.fillRect(40 + i * 18, 14, 9, 14); c.fillRect(40 + i * 18, h - 28, 9, 14); }
        text(c, 'MOTION CONTROLLER', 760, 334, 28, '#e8efe9'); text(c, 'A', 470, 60, 26, '#e8efe9'); text(c, 'B', 690, 60, 26, '#e8efe9');
      }),
      reader: paint(256, 384, (c, w, h) => {
        c.fillStyle = '#1c4c9c'; c.fillRect(0, 0, w, h); traces(c, w, 150, 14, 77, '#2f66bf'); c.strokeStyle = '#d8a94a'; c.lineWidth = 5;
        for (let k = 0; k < 4; k++) c.strokeRect(22 + k * 13, 168 + k * 13, 212 - k * 26, 190 - k * 26);
        c.fillStyle = '#d8a94a'; for (let i = 0; i < 8; i++) c.fillRect(30 + i * 25, 10, 14, 18); text(c, 'RFID 13.56 MHz', 128, 146, 20, '#e6edf8');
      }),
      servo: paint(256, 192, (c, w, h) => { c.fillStyle = '#c9ccce'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1c1e'; c.fillRect(0, 0, w, 84); text(c, 'MG996R', 128, 44, 50, '#f4f4f2', 700); text(c, 'Metal gear servo', 128, 120, 27, '#1a1c1e'); text(c, '4.8 to 6 V', 128, 158, 25, '#1a1c1e'); }),
      motor: paint(256, 128, (c, w, h) => { c.fillStyle = '#e4e5e4'; c.fillRect(0, 0, w, h); text(c, 'NEMA 17', 128, 46, 46, '#17191b', 700); text(c, 'Stepper 1.8°', 128, 94, 30, '#17191b'); }),
      supply: paint(512, 330, (c, w, h) => {
        c.fillStyle = '#b9bdc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2e31'; for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) { c.beginPath(); c.arc(24 + x * 20 + (y & 1) * 10, 32 + y * 22, 6.5, 0, 7); c.fill(); }
        c.fillStyle = '#f3f2ee'; c.fillRect(306, 40, 184, 250); text(c, '12 V DC', 398, 90, 40, '#17191b', 700); text(c, 'Power', 398, 150, 32, '#17191b'); text(c, 'supply', 398, 188, 32, '#17191b');
      }),
      tooth: paint(1024, 64, (c, w, h) => {      // 80 mm of belt: 40 teeth in the upper half, the smooth back in the lower half
        c.fillStyle = '#26282b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const g = c.createLinearGradient(i * 25.6, 0, i * 25.6 + 25.6, 0); g.addColorStop(0, '#0d0e0f'); g.addColorStop(0.28, '#5a5f64'); g.addColorStop(0.6, '#3a3e42'); g.addColorStop(0.78, '#0d0e0f'); c.fillStyle = g; c.fillRect(i * 25.6, 0, 25.6, 32); }
        c.fillStyle = '#ffd400'; c.fillRect(0, 0, 30, h);
      }, T.RepeatWrapping)
    };
    return art;
  }

  // ---------- parts used more than once ----------
  const wheelBody = () => lathe([[4.8, -5.1], [9.2, -5.1], [12, -2], [12, 2], [9.2, 5.1], [4.8, 5.1]], 40);                      // solid V wheel, 24 mm
  const wheelCore = () => join([cyl(4.9, 10.4, 24), cyl(3.4, 1.2, 6).translate(0, 5.8, 0)]);
  const wheelMark = () => box(5, 0.3, 1.6).translate(7, 5.15, 0);
  const pulleyBody = () => join([gear(20, 6.15, 5.35, 7), cyl(8, 1, 36).translate(0, 4, 0), cyl(8, 1, 36).translate(0, -4, 0), cyl(3.9, 0.5, 6).translate(0, 4.7, 0)]);
  function microswitch(b, x, y, z, rx, rz) {             // snap switch with a roller lever; the lever is on its local top
    b.frame = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, rz)), V(1, 1, 1));
    b.add(round(20, 10, 6.4, 0.8), M.black); b.add(box(3, 1.4, 3), M.red, -3, 5.5, 0); b.add(box(18, 0.5, 4), M.steel, 0.5, 6.7, 0, 0, 0, 0.05); b.add(cyl(2, 3.6, 20), M.white, 8.6, 8.4, 0, RX);
    for (const p of [-7.5, 0, 7.5]) b.add(box(0.8, 4, 3), M.brass, p, -6.8, 0); for (const p of [-5, 5]) b.add(cyl(1.6, 6.7, 14), M.steel, p, -2.4, 0, RX); b.frame = null;
  }

  function build(W, D) {
    const P = prints(), mech = new T.Group(), low = group(mech, 0, -LOW, 0), st = batch(low), tray = batch(mech), L = 34, R = W - 34, FZ = D - 32;
    // ----- motors and their brackets
    for (const [x, y, s] of [[L, YA, 1], [R, YB, -1]]) {
      st.add(plate(42, 42, 8, { r: 4.5, cut: true }), M.alu, x, -91.5, MZ); st.add(plate(41, 41, 18, { r: 3.5, cut: true }), M.black, x, -104.5, MZ); st.add(plate(42, 42, 8, { r: 4.5, cut: true }), M.alu, x, -117.5, MZ);
      st.add(plate(42, 42, 3, { r: 3, holes: [[0, 0, 11.6]] }), M.powder, x, -86, MZ); st.add(cyl(11, 3.4, 40), M.alu, x, -85.8, MZ); st.add(box(42, 22, 2.5), M.powder, x, -74, 7.6);
      for (const a of [-15.5, 15.5]) { for (const c of [-15.5, 15.5]) st.bolt(2.7, x + a, -84.5, MZ + c); st.bolt(2.7, x + a, -72, 8.8, RX); }
      st.add(cyl(2.5, y + 5 + 84, 20), M.steel, x, (y + 5 - 84) / 2, MZ); st.add(cyl(6.6, 5, 30), M.alu, x, y - 7, MZ);              // shaft and pulley hub
      st.add(round(7, 7, 15, 0.8), M.nylon, x + s * 23.5, -116, MZ); label(mech, P.motor, 28, 14, x, -104.5, MZ + 20.7);
      wire.forEach((m, i) => { const z = MZ - 4.5 + i * 3, e = W / 2 - (s > 0 ? 112 : 6) + i * 3; st.add(tube([[x + s * 26, -116, z], [x + s * 42, -118, z - 4], [x + s * 70, LOW - 141, 10 + i * 1.3], [e - s * 40, LOW - 143, 10 + i * 1.3], [e, LOW - 146, 17]], 0.75, 40, 6), m); });
    }
    // ----- pulleys: kind g rides on the gantry
    const pulleys = [[L, YA, MZ, 'a', 1], [R, YB, MZ, 'b', -1], [R, YA, MZ, 'a', 1], [R, YA, FZ, 'a', 1], [L, YB, BZ, 'b', -1], [L, YB, FZ, 'b', -1], [L, YA, 16 - PR, 'a', 1, 'g'], [R - 2 * PR, YA, 16 + PR, 'a', -1, 'g'], [R, YB, 16 - PR, 'b', -1, 'g'], [L + 2 * PR, YB, 16 + PR, 'b', 1, 'g']];
    for (const [x, z, y] of [[R, MZ, YA], [L, BZ, YB]]) {  // idlers that hang from the side wall, so the gantry plate passes below them
      const s = x < W / 2 ? -1 : 1; st.add(box(31, 3, 14), M.powder, x + s * 12.5, -46.5, z); st.add(box(2.5, 20, 14), M.powder, x + s * 26.6, -55, z); st.add(cyl(2.5, -48 - y + 5, 16), M.steel, x, (y - 5 - 48) / 2, z); st.bolt(4.2, x, -45, z);
    }
    for (const [x, y] of [[R, YA], [L, YB]]) {           // front idlers stand on a bracket
      const s = x < W / 2 ? -1 : 1; st.add(plate(30, 34, 4, { r: 4 }), M.powder, x + s * 8, -122, FZ + 7); st.add(cyl(2.5, y + 125, 16), M.steel, x, (y - 115) / 2, FZ); st.add(cyl(5, y - 5 + 120, 24), M.alu, x, (y - 125) / 2, FZ); st.bolt(4.2, x, y + 5, FZ);
    }
    // ----- side rails
    for (const x of [46, W - 46]) {
      const s = x < W / 2 ? 1 : -1; st.add(rail(D - 60), M.alu, x, -96, D / 2 + 22);
      for (const z of [70, D / 2 + 22, D - 26]) { st.add(box(50, 3, 20), M.powder, x - s * 15, -107.6, z); st.add(box(2.5, 26, 20), M.powder, x - s * 38.6, -119, z); st.bolt(2.8, x, -109.1, z, Math.PI); }
    }
    microswitch(st, 66, -85, 37.5, RX, 0); st.add(box(12, 2, 34), M.powder, 66, -91.5, 23);
    // ----- controller tray, kept behind z = 62 so the servo and its lead never reach it
    {
      const q = 34.5, cx = W / 2, by = -149.4, bx = cx - 45; tray.add(plate(300, 55, 4, { r: 6 }), acrylic, cx, -158, q);
      tray.add(plate(150, 54, 1.6, { r: 3 }), M.pcb, bx, by - 0.9, q); label(mech, P.board, 149, 53, bx, by, q, -RX, 0, 0, { roughness: 0.4 });
      for (const a of [-70, 70]) for (const c of [-22, 22]) { tray.add(cyl(2.6, 5.6, 6), M.brass, bx + a, -153.2, q + c); tray.bolt(2.2, bx + a, by, q + c); }
      tray.add(box(18, 0.9, 25.5), M.black, bx - 42, by + 0.5, q - 2); tray.add(round(15.8, 2.6, 17.6, 0.5), M.steel, bx - 42, by + 2.2, q + 1.4); tray.add(round(9, 3.4, 7.5, 0.8), M.steel, bx - 42, by + 1.8, q + 23);      // ESP32 module and USB socket
      for (const x of [bx - 6, bx + 26]) {              // stepper drivers with heat sinks
        for (const a of [-7, 7]) tray.add(box(2.4, 8, 20), M.black, x + a, by + 4, q + 2); tray.add(box(15.4, 1.4, 20.4), M.red, x, by + 8.7, q + 2); tray.add(box(9, 1.6, 9), M.alu, x, by + 10.2, q + 2); for (let i = -2; i <= 2; i++) tray.add(box(0.9, 5, 9), M.alu, x + i * 2, by + 13.4, q + 2);
        tray.add(cyl(4, 11, 24), M.black, x, by + 5.5, q - 14.5); tray.add(cyl(3.6, 0.3, 24), M.alu, x, by + 11.1, q - 14.5);
      }
      for (const x of [bx - 65, bx + 52]) { tray.add(round(15, 10, 9, 0.6), M.green, x, by + 5, q - 20); for (const a of [-3.6, 3.6]) tray.add(cyl(2, 0.5, 14), M.steel, x + a, by + 10.1, q - 20); }
      for (const x of [bx - 20, bx + 4, bx + 46]) tray.add(round(12, 7, 6, 0.6), M.nylon, x, by + 3.5, q + 21);
      const r = rng(5); for (let i = 0; i < 26; i++) tray.add(box(2, 0.8, 1.25), i % 3 ? M.black : M.nylon, bx + 38 + (i % 7) * 4.6, by + 0.5, q - 7 + Math.floor(i / 7) * 5 + r());
      tray.add(round(84, 26, 54, 1.2), M.alu, cx + 96, -143, q); label(mech, P.supply, 80, 51, cx + 96, -129.9, q, -RX, 0, 0, { metalness: 0.3 }); label(mech, P.supply, 80, 24, cx + 96, -143, q + 27.1);
    }
    tray.end();
    st.end();

    // ----- gantry: crosses the table and rolls front to back
    const gantry = group(low), ga = batch(gantry);
    ga.add(rail(W - 150), M.alu, W / 2, BEAM, 0, 0, RX, 0);
    for (const x of [46, W - 46]) {
      const s = x < W / 2 ? 1 : -1; ga.add(plate(74, 56, 4, { r: 7, holes: [[-10, 18, 5], [-10, -18, 5], [12, 18, 4], [12, -18, 4]] }), M.powder, x, -82, 0); ga.add(box(12, 4, 20), M.alu, x + s * 32, -78, 0); ga.add(box(3, 24, 20), M.powder, x + s * 27.2, -68, 0); ga.bolt(3.2, x + s * 25.7, -64, 0, 0, s * RX);
      for (const a of [-21.9, 21.9]) for (const c of [-14, 14]) { ga.bolt(3.6, x + a, -80, c); ga.add(cyl(2.5, 20, 14), M.steel, x + a, -94, c); }
    }
    for (const [x, y, z, , , g] of pulleys) if (g) { ga.add(cyl(2.5, y + 5 + 84, 14), M.steel, x, (y + 5 - 84) / 2, z); ga.add(cyl(4.4, y - 5 + 80.2, 20), M.alu, x, (y - 5 - 80) / 2, z); ga.bolt(4, x, y + 4.8, z); }
    microswitch(ga, 34, -50, 25, 0, -RX); ga.add(box(3, 34, 5), M.powder, 28.5, -65, 28); ga.end();

    // ----- carriage: servo, belt clamps, tag reader
    const head = group(gantry), he = batch(head);
    he.add(plate(62, 58, 4, { r: 6, holes: [[0, -6, 9], [0, 14, 5]] }), M.powder, 0, -50, 0);
    for (const x of [-18, 18]) for (const z of [-17.5, 17.5]) { he.add(cyl(2, 24, 12), M.steel, x, -61, z); he.bolt(3, x, -48, z); }
    for (const x of [-16, 16]) { he.add(round(8, 9, 8, 1), M.printed, x, -56.6, 17.4); he.add(round(8, 9, 8, 1), M.printed, x, -75.2, 17.4); he.add(box(8, 3, 9), M.printed, x, -81, 17.6); he.bolt(1.8, x, -57, 21.4, RX); he.bolt(1.8, x, -75, 21.4, RX); }
    he.add(box(38, 2.5, 9), M.alu, 0, -53.2, 26); const servo = group(head, 0, LOW - 5, 0), sv = batch(servo);
    { const s = outline(38, 83, 4), w = new T.Path(); w.moveTo(-10.3, -35.9); w.lineTo(-10.3, 4.9); w.lineTo(10.3, 4.9); w.lineTo(10.3, -35.9); w.closePath(); s.holes.push(w); sv.add(prism(s, 2), M.alu, 0, -114.5, 24.7 - 2); }
    sv.add(round(19.7, 40.7, 30.6, 1.4), M.black, 0, -130, 12.3); sv.add(round(19.3, 40.2, 6.4, 1.4), M.black, 0, -130, 30.6); sv.add(cyl(9.2, 2, 36), M.black, 0, PIVOT, 34.4, RX); sv.add(prism(outline(19, 54.5, 2), 2.6), M.black, 0, -130, 25.2);
    for (const x of [-5, 5]) for (const y of [-154.4, -105.6]) sv.bolt(2.2, x, y, 26.5, RX); for (const x of [-7, 7]) for (const y of [-147, -113]) if (y < -120) sv.add(cyl(1.3, 0.3, 12), M.steel, x, y, 33.9, RX);
    sv.add(cyl(3, 4, 24), M.brass, 0, PIVOT, 36, RX); for (const s of [-1, 1]) label(servo, P.servo, 26, 20, s * 9.95, -130, 12, 0, s * RX, 0);
    servoWire.forEach((m, i) => sv.add(tube([[-2.4 + i * 2.4, -149.6, 4], [-2.4 + i * 2.4, -153.2, 1], [-3 + i * 2, -152, -4], [-1.6 + i * 1.6, -148, -7]], 0.9, 16, 6), m));
    sv.end();
    for (const x of [-19, 19]) for (const z of [-14, 26]) { he.add(cyl(1.8, 38 + LOW, 16), M.steel, x, -29 + LOW / 2, z); he.add(cyl(4, 2, 20), M.brass, x, -47, z); }
    he.add(box(36, 3, 12), M.printed, 44, -49.5, -4); for (const z of [-26, 18]) { he.add(cyl(2.2, 35 + LOW, 6), M.nylon, 46, -30 + LOW / 2, z); he.bolt(1.9, 46, LOW - 10.7, z); } he.add(box(6, 3, 48), M.printed, 46, -48, -4);
    he.add(plate(38, 56, 1.6, { r: 2 }), M.blue, 46, LOW - 11.6, -4); label(head, P.reader, 37.6, 55.6, 46, LOW - 10.7, -4, -RX); he.add(box(7, 1, 7), M.black, 46, LOW - 10.3, -20.5); he.add(round(4, 1.6, 10, 0.5), M.steel, 33, LOW - 10, -18);
    microswitchTarget(he); he.end();

    // ----- lift: slider-crank under the magnet. Drawn at the raised position
    const lift = group(group(head, 0, LOW, 0)), li = batch(lift);
    li.add(plate(48, 60, 4, { r: 6, holes: [[-14, 22, 3], [14, 22, 3]] }), M.alu, 0, -22.4, 12); for (const x of [-19, 19]) for (const z of [-14, 26]) li.add(cyl(4, 7, 20), M.brass, x, -23.6, z);
    li.add(lathe([[14.9, 0], [18.6, 0], [18.6, 11.6], [17.6, 12.4], [15.2, 12.4]], 48), M.printed, 0, -20.4, 0); for (const y of [-18, -13]) li.add(lathe([[0, 0], [14.4, 0], [15, 0.6], [15, 4.4], [14.4, 5], [0, 5]], 56), M.nickel, 0, y, 0);
    li.add(box(10, 47, 2.4), M.alu, 0, -40, 38); li.add(cyl(2.6, 8, 18), M.brass, 0, PIN, 41.4, RX); li.bolt(3.6, 0, PIN, 44.4, RX); li.end();
    const grip = mesh(lift, new T.TorusGeometry(16.6, 0.8, 8, 48).rotateX(RX), std(0xffd400, { emissive: 0xffd400, emissiveIntensity: 0 }), 0, -7.9, 0, false);
    const crank = group(servo, 0, PIVOT, 38), cb = batch(crank); cb.add(cyl(9, 2.4, 32), M.nylon, 0, 0, 0, RX); cb.add(bar(CR, 5.4, 2.4), M.nylon); cb.add(cyl(2.4, 6.4, 18), M.brass, 0, CR, 3, RX); cb.bolt(2.6, 0, 0, 1.2, RX); cb.end();
    const link = group(lift, 0, PIN, 42.7), lb = batch(link); lb.add(bar(ROD, 5, 2.4, 2.7), M.alu, 0, 0, 0, 0, 0, Math.PI); lb.end();

    // ----- everything that spins, drawn with instances
    const many = (g, m, n) => { const i = new T.InstancedMesh(g, m, n); i.frustumCulled = false; i.castShadow = i.receiveShadow = true; low.add(i); return i; };
    const wheels = []; for (const x of [46, W - 46]) for (const a of [-21.9, 21.9]) for (const c of [-14, 14]) wheels.push([x + a, -96, c, 12, Math.sign(a), 0]); for (const x of [-18, 18]) for (const z of [-17.5, 17.5]) wheels.push([x, BEAM, z, MINI, Math.sign(z), 1]);
    const wA = many(wheelBody(), M.pom, 12), wB = many(wheelCore(), M.steel, 12), wC = many(wheelMark(), M.nylon, 12), pA = many(pulleyBody(), M.alu, 10), pB = many(box(3.2, 0.5, 1.6).translate(6, 4.6, 0), M.accent, 10);
    const X = new T.Matrix4(), Q = new T.Quaternion(), at = V(), big = V();
    const put = (list, i, x, y, z, a, s, t) => { X.compose(at.set(x, y, z), Q.setFromAxisAngle(UP, a), big.set(s, t, s)); list.forEach(m => m.setMatrixAt(i, X)); };

    // ----- belts: a band 6 mm high and 1.4 mm thick, rebuilt every frame along the true CoreXY route. Distance starts at the
    // carriage clamp, so the printed teeth stay fixed to the belt and travel as the lengths change.
    const beltMat = new T.MeshStandardMaterial({ map: P.tooth, side: T.DoubleSide, roughness: 0.75 });
    function route(cx, gz, corner) {                     // belt A; belt B is its mirror image
      const p = [[cx - 13, gz + 16]], arc = (x, z, a, b) => { for (let i = 0; i <= 8; i++) { const t = (a + (b - a) * i / 8) * Math.PI / 180; p.push([x + PR * Math.cos(t), z + PR * Math.sin(t)]); } };
      arc(L, gz + 16 - PR, 90, 180); arc(L, MZ, 180, 270); arc(R, corner, 270, 360); arc(R, FZ, 0, 180); arc(R - 2 * PR, gz + 16 + PR, 360, 270); p.push([cx + 13, gz + 16]); return p;
    }
    const N = 47, belts = [0, 1].map(() => {
      const g = new T.BufferGeometry(), idx = []; for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(N * 8 * n), n));
      for (let i = 0; i < N - 1; i++) for (let f = 0; f < 4; f++) { const a = 8 * i + 2 * f, b = a + 8; idx.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(idx);
      const m = mesh(low, g, beltMat, 0, 0, 0, false); m.frustumCulled = false; return g;
    });
    function lay(g, pts, y, flip) {
      const A = g.attributes.position.array, B = g.attributes.normal.array, C = g.attributes.uv.array, H = 3; let s = 0;
      pts.forEach(([x, z], i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(x - a[0], z - a[1]);
        const m = flip ? -1 : 1, X0 = flip ? W : 0, u = s / 80;
        // pairs: toothed side, back, top edge, bottom edge
        [[0.75, H, 0.75, -H, nx, 0, nz, 0.98, 0.52], [-0.65, H, -0.65, -H, -nx, 0, -nz, 0.45, 0.05], [0.75, H, -0.65, H, 0, 1, 0, 0.3, 0.2], [0.75, -H, -0.65, -H, 0, -1, 0, 0.3, 0.2]].forEach(([o1, h1, o2, h2, a1, a2, a3, v1, v2], f) => {
          [[o1, h1, v1], [o2, h2, v2]].forEach(([o, h, v], e) => { const k = 8 * i + 2 * f + e; A[3 * k] = X0 + m * (x + nx * o); A[3 * k + 1] = y + h; A[3 * k + 2] = z + nz * o; B[3 * k] = m * a1; B[3 * k + 1] = a2; B[3 * k + 2] = a3; C[2 * k] = u; C[2 * k + 1] = v; });
        });
      });
      for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true; return s;
    }
    const cable = mesh(mech, new T.BufferGeometry(), M.rubber, 0, 0, 0, false); cable.frustumCulled = false;

    const rig = {
      mech, gantry, head, lift, crank, link, belts: [0, 0], parts: { frame: st.boxes, gantry: ga.boxes, head: he.boxes, servo: sv.boxes, tray: tray.boxes, lift: li.boxes, crank: cb.boxes },
      update(S) {
        const { x, z } = S.mag, a = S.crank; gantry.position.z = z; head.position.x = x; lift.position.y = -(1 - S.mag.lift) * JT.DROP;
        crank.rotation.z = -a; link.rotation.z = Math.asin(CR * Math.sin(a) / ROD); grip.material.emissiveIntensity = S.carrying && S.mag.lift > 0.5 ? 0.9 : 0;
        pulleys.forEach(([px, py, pz, belt, dir, g], i) => put([pA, pB], i, px, py, pz + (g ? z : 0), -dir * S.belt[belt] / PR, 1, 1));
        wheels.forEach(([wx, wy, wz, r, dir, h], i) => put([wA, wB, wC], i, wx + (h ? x : 0), wy, wz + z, dir * (h ? x : z) / r, r / 12, h ? 0.86 : 1));
        for (const m of [wA, wB, wC, pA, pB]) m.instanceMatrix.needsUpdate = true;
        rig.belts = [lay(belts[0], route(x, z, MZ), YA, false), lay(belts[1], route(W - x, z, BZ), YB, true)];
        const s = V(W / 2 + 6, -147, 58), e = V(x, -153, z - 7), c = new T.CatmullRomCurve3([s, V(s.x + (e.x - s.x) * 0.2, -150, s.z + 21), V((s.x + e.x) / 2, -166, (s.z + e.z) / 2 + 10), V(e.x, -158, e.z + 1), e]); cable.geometry.dispose(); cable.geometry = new T.TubeGeometry(c, 28, 3.2, 7);
      }
    };
    return rig;
  }
  function microswitchTarget(b) { b.add(box(3, 8, 6), M.printed, -30, -55, 25); }       // the carriage presses the side switch with this tab

  // ---------- sensor layer in the underside of the wood ----------
  function sensors(W, D) {
    const g = new T.Group(), b = batch(g, false), nx = Math.floor((W - 150) / 100) + 1, nz = Math.floor((D - 150) / 100) + 1, x0 = (W - (nx - 1) * 100) / 2, z0 = (D - (nz - 1) * 100) / 2, list = [];
    for (let j = 0; j < nz; j++) {
      const z = z0 + j * 100; b.add(box((nx - 1) * 100 + 30, 0.6, 9), M.pcb, W / 2, -4, z); for (const c of [-2.6, 0, 2.6]) b.add(box((nx - 1) * 100 + 26, 0.1, 0.7), M.gold, W / 2, -4.35, z + c);
      for (let i = 0; i < nx; i++) { const x = x0 + i * 100; list.push({ x, z }); b.add(round(4.2, 1.6, 3.2, 0.4), M.black, x, -5.1, z); for (const c of [-1.3, 0, 1.3]) b.add(box(0.5, 0.4, 2.6), M.steel, x + c, -4.7, z + 2.6); }
    }
    const mux = Math.ceil(list.length / 16);             // one 16-channel multiplexer for every 16 sensors
    b.add(box(W - 160, 0.6, 5), M.pcb, W / 2, -4, 40);
    for (let k = 0; k < mux; k++) { const x = W * (k + 1) / (mux + 1); b.add(plate(42, 18, 1.4, { r: 1.5 }), M.blue, x, -8, 24); b.add(round(15.4, 1.8, 7.5, 0.4), M.black, x, -9.6, 24); for (let i = 0; i < 12; i++) for (const c of [-4.6, 4.6]) b.add(box(0.5, 0.3, 1.8), M.steel, x - 7 + i * 1.27, -8.9, 24 + c); }
    b.end();
    const leds = new T.InstancedMesh(new T.CylinderGeometry(4.6, 4.6, 0.5, 20), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), list.length), X = new T.Matrix4(), c = new T.Color(), lo = new T.Color(0x20262a), hi = new T.Color(0xffd400);
    list.forEach((h, i) => { leds.setMatrixAt(i, X.makeTranslation(h.x, -3.2, h.z)); leds.setColorAt(i, lo); }); leds.frustumCulled = false; g.add(leds);
    return { group: g, list, mux, update(objs) { list.forEach((h, i) => { let f = 0; for (const o of objs) if (!o.held) f += 2.54e5 / Math.hypot(o.x - h.x, o.z - h.z, 9) ** 3; leds.setColorAt(i, c.copy(lo).lerp(hi, Math.min(1, f * 1.1))); }); leds.instanceColor.needsUpdate = true; } };
  }

  // Name, explanation and position of every labelled part
  const labels = (W, D, count) => [
    ['Stepper motor A', 'Motor A is fixed to the frame and drives belt A. A fixed motor adds no weight to the moving carriage.', () => [34, -100 - LOW, MZ]],
    ['Stepper motor B', 'Motor B drives belt B. Turning both motors the same way moves the carriage front to back. Opposite directions move it sideways.', () => [W - 34, -100 - LOW, MZ]],
    ['GT2 timing belts', 'Two toothed belts run at two heights. The yellow marks show each belt travelling along the true CoreXY route.', () => [W - 28, -66 - LOW, D * 0.6]],
    ['Linear gantry', 'A 20 × 20 mm aluminium profile on V-wheels carries the carriage across the table.', S => [S.mag.x > W / 2 ? W * 0.24 : W * 0.76, BEAM - LOW, S.mag.z]],
    ['Neodymium magnet', 'Two 30 × 5 mm magnets, one on the other. They rise to 2 mm below the wood to hold a coaster, and drop 44 mm to release it.', S => [S.mag.x, -8 - (1 - S.mag.lift) * JT.DROP, S.mag.z]],
    ['Lift servo', 'The servo turns a 22 mm crank half a turn. At the top the crank lines up with the load, so the servo carries almost none of it.', S => [S.mag.x, -134, S.mag.z + 40]],
    ['RFID reader', 'Reads the tag in each coaster, so the controller knows which item it is moving.', S => [S.mag.x + 60, -11, S.mag.z - 20]],
    ['Hall sensor array', `${count} magnetic sensors in the underside of the wood. Each lights up yellow here when a coaster magnet is near.`, () => [W * 0.62, -4, D * 0.45]],
    ['Motion controller', 'An ESP32 and two motor drivers. It plans the path, shapes the motion and drives both motors and the servo.', () => [W / 2 - 40, -146, 34]],
    ['Limit switch', 'The carriage touches two switches at start-up. This sets its zero position.', () => [66, -85 - LOW, 41]]];
  return { build, sensors, labels };
})();
