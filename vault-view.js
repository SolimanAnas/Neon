// The Vault and pickups share one set of emblems. Build each texture only once.
window.NeonVaultView = (() => {
  const { items, powerKeys, drives } = window.NeonVault;
  const icons = {
    magnet:
      '<path d="M24 23v35a26 26 0 0 0 52 0V23H59v35a9 9 0 0 1-18 0V23Z"/><path fill="#fff" d="M24 23h17v12H24zm35 0h17v12H59z"/>',
    warp: '<path d="M24 19h52v10H24zm0 52h52v10H24zm7-39h38L54 50l15 18H31l15-18z"/><path fill="#092743" d="M37 65l13-10 13 10z"/>',
    phantom:
      '<path d="M21 80V46a29 29 0 0 1 58 0v34L64 70 50 81 36 70Z"/><path fill="#1a1844" d="M31 41l15 5v8q-15 1-15-13m38 0-15 5v8q15 1 15-13"/>',
    shock:
      '<path d="M52 12 17 57h26l-5 32 43-51H55l9-26Z"/><path fill="none" stroke="white" stroke-width="4" d="M32 21Q14 27 12 49m73 1Q83 71 62 81"/>',
    portal:
      '<g fill="none" stroke="currentColor" stroke-width="7"><circle cx="50" cy="50" r="36" stroke-dasharray="60 15.4"/><circle cx="50" cy="50" r="24" stroke-dasharray="22 8"/></g><path d="m50 33 5 12 12 5-12 5-5 12-5-12-12-5 12-5Z"/>',
  };
  const rabbit = `<path d="M31 44C12 4 35-9 45 39L55 39C62-6 89 0 69 44Q84 54 78 74L64 87H36L22 74Q16 54 31 44Z"/>
    <path fill="#283458" d="M35 40Q24 8 34 23L41 40ZM59 40 68 21Q75 12 65 41Z"/>
    <rect x="26" y="52" width="48" height="21" rx="10" fill="#08132c"/>
    <path fill="#74faff" d="M33 57 44 61v6Q33 68 33 57m34 0-11 4v6q11 1 11-10"/>
    <path d="m46 77 4 4 4-4" fill="#142040"/>`;
  icons.white = rabbit;
  icons.gold = rabbit + '<path d="M38 22 35 9l10 6 5-11 5 11 10-6-3 13Z"/>';
  icons.comet =
    rabbit +
    '<path fill="#fff" d="m81 5 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"/>';

  function emblem(key) {
    const color = items[key].color;
    const hex = "M50 4 90 27v46L50 96 10 73V27Z";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="shine" x2="0" y2="1"><stop stop-color="white"/><stop offset=".42" stop-color="${color}"/><stop offset="1" stop-color="${color}"/></linearGradient></defs>
      <path d="${hex}" fill="#09152e" stroke="${color}" stroke-width="4"/>
      <path d="${hex}" fill="${color}" opacity=".13"/>
      <path d="M11 27 50 5l39 22" fill="none" stroke="white" stroke-width="2"/>
      <g transform="translate(10 10) scale(.8)" color="${color}" fill="url(#shine)">${icons[key]}</g>
    </svg>`;
  }

  function bindDrives(dialog, collection, audio) {
    const grid = document.getElementById("vaultDrives");
    const status = document.getElementById("driveStatus");
    let playing, cancel;
    function stop(message = "") {
      cancel?.();
      cancel = undefined;
      if (playing) playing.setAttribute("aria-pressed", "false");
      playing = undefined;
      status.textContent = message;
      if (message) status.scrollIntoView({ block: "nearest" });
    }
    dialog.addEventListener("close", () => stop());
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

    const cards = Object.entries(drives).map(([key, drive]) => {
      const card = document.createElement("div");
      card.style.setProperty("--color", drive.color);
      card.innerHTML = `<button type="button" aria-pressed="false" class="listen">
          <svg viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
            <path d="M4 10v4 M9 5v14 M14 2v20 M19 7v10 M24 10v4"/>
          </svg></button>
        <div><strong></strong><small>Discoveries · <bdi dir="ltr"></bdi></small></div>
        <button type="button" class="choose"></button>`;
      const listen = card.querySelector(".listen"), choose = card.querySelector(".choose");
      card.querySelector("strong").textContent = drive.name;
      listen.setAttribute("aria-label", "Preview " + drive.name);
      listen.addEventListener("click", () => {
        const same = playing === listen;
        stop();
        if (same) return;
        playing = listen;
        listen.setAttribute("aria-pressed", "true");
        cancel = audio.preview(key, stop);
      });
      choose.addEventListener("click", () => {
        if (!collection.equipDrive(key)) return;
        stop();
        audio.select();
        render();
      });
      grid.append(card);
      return { key, card, choose };
    });
    function render() {
      for (const { key, card, choose } of cards) {
        const active = key === (collection.equipped.drive ?? "plasma");
        const unlocked = collection.unlocked(key);
        card.classList.toggle("equipped", active);
        card.classList.toggle("locked", !unlocked);
        card.querySelector("small").hidden = unlocked;
        card.querySelector("bdi").textContent = collection.found.size + " / " + drives[key].finds;
        choose.hidden = !unlocked;
        choose.setAttribute("aria-pressed", String(active));
        choose.textContent = active ? "Equipped" : "Equip";
        choose.setAttribute("aria-label", "Equip " + drives[key].name);
      }
    }
    return render;
  }

  function bindVault(collection, onChange, audio) {
    const dialog = document.getElementById("vault");
    const open = document.getElementById("openVault");
    const count = document.getElementById("vaultCount");
    const total = Object.keys(items).length;
    const renderDrives = bindDrives(dialog, collection, audio);
    function render() {
      renderDrives();
      count.textContent = collection.found.size + " / " + total;
      open.classList.remove("new-find");
      for (const [key, item] of Object.entries(items)) {
        const card = document.getElementById("find-" + key);
        const found = collection.found.has(key);
        const active = collection.equipped[item.slot] === key;
        card.classList.toggle("locked", !found);
        card.classList.toggle("equipped", active);
        card.querySelector("strong").textContent =
          found || !item.reward ? item.name : "Undiscovered";
        card.querySelector("small").textContent =
          found && item.reward ? item.reward : item.hint;
        const button = card.querySelector("button");
        if (button) {
          button.hidden = !found;
          button.textContent = active ? "Unequip" : "Equip";
          button.setAttribute(
            "aria-label",
            button.textContent + " " + item.reward,
          );
        }
      }
    }
    for (const [key, item] of Object.entries(items)) {
      const card = document.createElement("div");
      card.id = "find-" + key;
      card.style.setProperty("--color", item.color);
      card.innerHTML = `<img width="56" height="56" alt=""><div><strong></strong><small></small></div>`;
      card.querySelector("img").src = imageURL(key);
      if (item.slot) {
        const equip = document.createElement("button");
        equip.type = "button";
        equip.addEventListener("click", () => {
          collection.equip(key);
          onChange();
          render();
        });
        card.append(equip);
      }
      const section = powerKeys.includes(key) ? "vaultPowers" : "vaultSecrets";
      document.getElementById(section).append(card);
    }
    open.addEventListener("click", () => {
      render();
      dialog.showModal();
    });
    document.getElementById("closeVault").onclick = () => dialog.close();
    return (key) => {
      if (collection.discover(key)) open.classList.add("new-find");
    };
  }

  function imageURL(key) {
    return (
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(emblem(key))
    );
  }

  function create(THREE, world, glowMap) {
    const group = new THREE.Group();
    world.add(group);
    const sprites = {};
    const loader = new THREE.TextureLoader();
    for (const [key, item] of Object.entries(items)) {
      const token = new THREE.Group();
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          color: item.color,
          map: glowMap,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.setScalar(key === "portal" ? 1.4 : 0.95);
      halo.position.z = -0.04;
      token.add(halo);
      if (key === "portal") {
        for (let i = 0; i < 3; i++) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(
              0.4 - i * 0.046,
              0.013,
              6,
              64,
              i ? 4.9 : 2 * Math.PI,
            ),
            new THREE.MeshBasicMaterial({
              color: [0x9f4cff, 0xfaddff, 0x729aff][i],
            }),
          );
          ring.position.z = -i * 0.075;
          token.add(ring);
        }
      } else {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: loader.load(imageURL(key)),
            transparent: true,
            depthWrite: false,
          }),
        );
        sprite.scale.setScalar(0.43);
        sprite.renderOrder = 2;
        token.add(sprite);
      }
      token.visible = false;
      group.add(token);
      sprites[key] = token;
    }

    const burst = new THREE.Group();
    const chip = new THREE.OctahedronGeometry(0.095);
    const debris = [0xff8121, 0xffda76, 0xfff5c9].map(
      (color) => new THREE.MeshBasicMaterial({ color }),
    );
    for (let i = 0; i < 24; i++) burst.add(new THREE.Mesh(chip, debris[i % 3]));
    burst.visible = false;
    group.add(burst);
    let age = 0;
    function shatter(z) {
      age = 0;
      burst.position.z = z;
      burst.visible = true;
    }

    // A helix of luminous guide strips surrounds the bonus rail.
    const tunnel = new THREE.Group();
    world.add(tunnel);
    tunnel.visible = false;
    const gems = [];
    function buildTunnel() {
      for (let i = 0; i < 6; i++) {
        const points = [];
        for (let j = 0; j <= 160; j++) {
          const a = (i * Math.PI) / 3 + j * 0.065;
          points.push(
            new THREE.Vector3(
              2.65 * Math.cos(a),
              2.65 * Math.sin(a),
              3 - j * 0.45,
            ),
          );
        }
        tunnel.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(
              new THREE.CatmullRomCurve3(points),
              160,
              0.026,
              5,
            ),
            new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8150ff : 0xe1adff }),
          ),
        );
      }
      const crystal = new THREE.OctahedronGeometry(0.17);
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xad57ff,
        emissiveIntensity: 0.75,
        flatShading: true,
      });
      const glow = new THREE.SpriteMaterial({
        map: glowMap,
        color: 0x933eff,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let i = 0; i < 19; i++) {
        const m = new THREE.Mesh(crystal, material);
        const aura = new THREE.Sprite(glow);
        aura.scale.set(0.85, 0.85, 1);
        m.add(aura);
        m.scale.y = 1.45;
        world.add(m);
        gems.push(m);
      }
    }
    function bonus(on, startAngle = 0) {
      if (on && !gems.length) buildTunnel();
      tunnel.visible = on;
      for (const [i, m] of gems.entries()) {
        m.visible = on;
        if (!on) continue;
        m.userData.angle = startAngle + Math.sin(i * 0.7) * 0.92;
        m.position.set(
          Math.sin(m.userData.angle) * 1.18,
          Math.cos(m.userData.angle) * 1.18,
          -18 - i * 13,
        );
      }
    }
    function update(offer, t, dt, dz, reduced) {
      for (const [key, token] of Object.entries(sprites)) {
        token.visible = key === offer?.key;
        if (!token.visible) continue;
        const a = offer.angle;
        const hop =
          items[key].slot && !reduced ? 0.08 * Math.abs(Math.sin(t * 7)) : 0;
        const r = key === "portal" ? 1.24 : 1.19 + hop;
        token.position.set(Math.sin(a) * r, Math.cos(a) * r, offer.z);
        if (key === "portal" && !reduced) {
          token.children[2].rotation.z = t * 3;
          token.children[3].rotation.z = -t * 4;
        }
      }
      if (tunnel.visible && !reduced) tunnel.rotation.z += dt * 1.8;
      if (!burst.visible) return;
      age += dt;
      burst.visible = age < 0.36 && !reduced;
      burst.position.z += dz * 0.38;
      burst.children.forEach((m, i) => {
        const a = i * 2.4;
        const r = 1.22 + age * (3 + (i % 7));
        m.position.set(r * Math.sin(a), r * Math.cos(a), age * ((i % 5) - 2));
        m.rotation.set(a, t * 5, a + t * 8);
        m.scale.setScalar(Math.max(0, 1 - age / 0.36));
      });
    }
    function clear() {
      bonus(false);
      burst.visible = false;
      for (const token of Object.values(sprites)) token.visible = false;
    }
    return { gems, update, shatter, bonus, clear };
  }
  return { bindVault, create };
})();
