/*
 * Neon Rail art loader.
 *
 * Reads the binary glTF models and textures in assets/ without extra
 * libraries, so the game keeps a single engine download. Every helper
 * returns a promise and rejects on failure; the game keeps its procedural
 * look for any piece that fails to load.
 *
 * Textures used for theme tinting are turned into greyscale (brightest
 * channel), so one material colour can recolour them for every theme.
 *
 * Runs in the browser (window.NeonRailArt). readGLB also runs in Node
 * (module.exports) so scripts can check the models.
 */
(function (root) {
  "use strict";

  const GLB_MAGIC = 0x46546c67;
  const CHUNK_JSON = 0x4e4f534a;
  const CHUNK_BIN = 0x004e4942;
  const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const ARRAYS = {
    5121: Uint8Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  };

  function toArrayBuffer(data) {
    if (data instanceof ArrayBuffer) return data;
    return data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    );
  }

  // Parses a GLB file into its JSON, the attribute arrays of the first mesh
  // primitive and the raw bytes of each embedded image.
  function readGLB(data) {
    const buffer = toArrayBuffer(data);
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== GLB_MAGIC) throw new Error("not a GLB");
    if (view.getUint32(4, true) !== 2) throw new Error("unsupported glTF");
    let json = null,
      bin = null;
    for (let at = 12; at < view.byteLength; ) {
      const length = view.getUint32(at, true);
      const type = view.getUint32(at + 4, true);
      const start = at + 8;
      if (type === CHUNK_JSON)
        json = JSON.parse(
          new TextDecoder().decode(new Uint8Array(buffer, start, length)),
        );
      else if (type === CHUNK_BIN) bin = { start, length };
      at = start + length;
    }
    if (!json || !bin) throw new Error("GLB is missing a chunk");

    function bytes(index) {
      const bufferView = json.bufferViews[index];
      return new Uint8Array(
        buffer,
        bin.start + (bufferView.byteOffset || 0),
        bufferView.byteLength,
      );
    }
    function accessor(index) {
      const a = json.accessors[index];
      const Type = ARRAYS[a.componentType];
      const size = COMPONENTS[a.type];
      if (!Type || !size) throw new Error("unsupported accessor");
      const bufferView = json.bufferViews[a.bufferView];
      const stride = bufferView.byteStride || 0;
      const count = a.count * size;
      const out = new Type(count);
      const offset = bin.start + (bufferView.byteOffset || 0);
      const src = offset + (a.byteOffset || 0);
      if (!stride || stride === size * Type.BYTES_PER_ELEMENT) {
        out.set(
          new Type(buffer.slice(src, src + count * Type.BYTES_PER_ELEMENT)),
        );
      } else {
        for (let i = 0; i < a.count; i++) {
          const row = new Type(
            buffer.slice(
              src + i * stride,
              src + i * stride + size * Type.BYTES_PER_ELEMENT,
            ),
          );
          out.set(row, i * size);
        }
      }
      return { array: out, size, min: a.min, max: a.max };
    }

    const primitive = json.meshes[0].primitives[0];
    const attributes = {};
    for (const [name, index] of Object.entries(primitive.attributes))
      attributes[name] = accessor(index);
    const index =
      primitive.indices === undefined ? null : accessor(primitive.indices);
    const material =
      primitive.material === undefined
        ? {}
        : json.materials[primitive.material];
    const images = (json.images || []).map((image) => ({
      bytes: bytes(image.bufferView),
      mimeType: image.mimeType || "image/png",
    }));
    const textureImage = (ref) =>
      ref && json.textures[ref.index] ? json.textures[ref.index].source : -1;
    const pbr = material.pbrMetallicRoughness || {};
    return {
      json,
      attributes,
      index,
      images,
      material: {
        name: material.name || "",
        baseColor: pbr.baseColorFactor || [1, 1, 1, 1],
        metallic: pbr.metallicFactor === undefined ? 1 : pbr.metallicFactor,
        roughness: pbr.roughnessFactor === undefined ? 1 : pbr.roughnessFactor,
        emissive: material.emissiveFactor || [0, 0, 0],
        normalScale: material.normalTexture
          ? material.normalTexture.scale || 1
          : 1,
        maps: {
          base: textureImage(pbr.baseColorTexture),
          emissive: textureImage(material.emissiveTexture),
          normal: textureImage(material.normalTexture),
          mr: textureImage(pbr.metallicRoughnessTexture),
        },
      },
    };
  }

  // Loads an image, trying each URL in turn (for example WebP, then PNG).
  function loadImage(urls) {
    const list = Array.isArray(urls) ? urls : [urls];
    return list.reduce(
      (prev, url) =>
        prev.catch(
          () =>
            new Promise((resolve, reject) => {
              const image = new Image();
              image.decoding = "async";
              image.onload = () => resolve(image);
              image.onerror = () => reject(new Error("image failed: " + url));
              image.src = url;
            }),
        ),
      Promise.reject(new Error("no image")),
    );
  }

  function imageFromBytes(bytes, mimeType) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
    return loadImage(url).finally(() => URL.revokeObjectURL(url));
  }

  function fetchBuffer(url) {
    return fetch(url).then((response) => {
      if (!response.ok) throw new Error(response.status + " " + url);
      return response.arrayBuffer();
    });
  }

  // Draws an image to a canvas. With grey set, each pixel becomes its
  // brightest channel, stretched so the brightest pixel is white.
  function toCanvas(image, options) {
    const o = options || {};
    const scale = o.maxSize
      ? Math.min(1, o.maxSize / Math.max(image.width, image.height))
      : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (o.grey) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const px = data.data;
      let top = 1;
      for (let i = 0; i < px.length; i += 4)
        top = Math.max(top, px[i], px[i + 1], px[i + 2]);
      const gain = (o.gain || 1) * (255 / top);
      for (let i = 0; i < px.length; i += 4) {
        const v = Math.min(255, Math.max(px[i], px[i + 1], px[i + 2]) * gain);
        px[i] = px[i + 1] = px[i + 2] = v;
      }
      ctx.putImageData(data, 0, 0);
    }
    return canvas;
  }

  function makeTexture(THREE, image, options) {
    const o = options || {};
    const source = o.grey || o.maxSize ? toCanvas(image, o) : image;
    const texture = new THREE.Texture(source);
    texture.flipY = !!o.flipY;
    texture.wrapS = texture.wrapT = o.clamp
      ? THREE.ClampToEdgeWrapping
      : THREE.RepeatWrapping;
    if (o.repeat) texture.repeat.set(o.repeat[0], o.repeat[1]);
    if (o.anisotropy) texture.anisotropy = o.anisotropy;
    texture.needsUpdate = true;
    return texture;
  }

  function loadTexture(THREE, urls, options) {
    return loadImage(urls).then((image) =>
      makeTexture(THREE, image, Object.assign({ flipY: true }, options)),
    );
  }

  // Loads a model: geometry plus its embedded images, ready for textures.
  function loadModel(THREE, url) {
    return fetchBuffer(url).then((buffer) => {
      const glb = readGLB(buffer);
      const geometry = new THREE.BufferGeometry();
      const names = {
        POSITION: "position",
        NORMAL: "normal",
        TEXCOORD_0: "uv",
        TANGENT: "tangent",
      };
      for (const [name, a] of Object.entries(glb.attributes))
        if (names[name])
          geometry.setAttribute(
            names[name],
            new THREE.BufferAttribute(a.array, a.size),
          );
      if (glb.index)
        geometry.setIndex(new THREE.BufferAttribute(glb.index.array, 1));
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      return Promise.all(
        glb.images.map((image) =>
          imageFromBytes(image.bytes, image.mimeType).catch(() => null),
        ),
      ).then((images) => ({ geometry, material: glb.material, images }));
    });
  }

  const api = {
    readGLB,
    loadImage,
    loadTexture,
    loadModel,
    makeTexture,
    toCanvas,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailArt = api;
})(typeof window !== "undefined" ? window : globalThis);
