const canvas = document.querySelector('#security-scene');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && !reducedMotion) {
  import('https://unpkg.com/three@0.171.0/build/three.module.js')
    .then(({ Scene, PerspectiveCamera, WebGLRenderer, Group, TorusGeometry, MeshStandardMaterial, Mesh, AmbientLight, PointLight, BoxGeometry, CylinderGeometry, OctahedronGeometry }) => {
      const scene = new Scene();
      const camera = new PerspectiveCamera(38, 1, .1, 100);
      camera.position.z = 7;
      const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));

      const group = new Group();
      scene.add(group);
      const metal = new MeshStandardMaterial({ color: 0x145d46, metalness: .75, roughness: .22 });
      const bright = new MeshStandardMaterial({ color: 0x72d6ae, metalness: .45, roughness: .2 });
      const ring = new Mesh(new TorusGeometry(1.55, .16, 18, 64), metal);
      ring.rotation.x = .28;
      group.add(ring);
      const body = new Mesh(new BoxGeometry(1.65, 1.35, .55), bright);
      body.position.y = -.25;
      group.add(body);
      const shackle = new Mesh(new TorusGeometry(.55, .12, 16, 48, Math.PI), metal);
      shackle.position.y = .65;
      shackle.rotation.z = Math.PI;
      group.add(shackle);
      const key = new Mesh(new OctahedronGeometry(.22), metal);
      key.position.set(0, -.25, .36);
      group.add(key);
      scene.add(new AmbientLight(0xffffff, 1.8));
      const light = new PointLight(0x72d6ae, 20, 20);
      light.position.set(3, 4, 5);
      scene.add(light);

      let pointerX = 0;
      let pointerY = 0;
      const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      addEventListener('resize', resize);
      resize();
      addEventListener('pointermove', (event) => {
        pointerX = (event.clientX / innerWidth - .5) * .42;
        pointerY = (event.clientY / innerHeight - .5) * .25;
      });
      const animate = () => {
        group.rotation.y += (pointerX - group.rotation.y) * .035;
        group.rotation.x += (-pointerY - group.rotation.x) * .035;
        group.position.y = Math.sin(Date.now() * .001) * .08;
        renderer.render(scene, camera);
        requestAnimationFrame(animate);
      };
      animate();
    })
    .catch(() => {
      canvas.style.display = 'none';
    });
} else if (canvas) {
  canvas.style.display = 'none';
}
