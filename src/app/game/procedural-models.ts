import * as THREE from 'three';

/**
 * Procedural 3D Models Builder
 * Assembles composite 3-12 part THREE.Group meshes following the Three.js skill directives.
 */

// Shared Materials cache to preserve draw calls and memory
export class ModelFactory {
  // Reusable materials
  private static matDarkSteel = new THREE.MeshStandardMaterial({
    color: 0x22252a,
    metalness: 0.85,
    roughness: 0.25,
  });

  private static matCrimsonGaze = new THREE.MeshStandardMaterial({
    color: 0xff1e38,
    emissive: 0xff0020,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });

  private static matVioletPlasma = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    emissive: 0xa855f7,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  private static matBloodFire = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  private static matObsidian = new THREE.MeshStandardMaterial({
    color: 0x111216,
    metalness: 0.4,
    roughness: 0.4,
  });

  private static matGoldCrown = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.2,
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
  });

  private static matBone = new THREE.MeshStandardMaterial({
    color: 0xd6d3cb,
    metalness: 0.1,
    roughness: 0.7,
  });

  private static matLava = new THREE.MeshStandardMaterial({
    color: 0xff3b10,
    emissive: 0xff5500,
    emissiveIntensity: 1.0,
    roughness: 0.5,
  });

  private static matVioletBone = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.55,
    roughness: 0.6,
  });

  private static matBleedingFlesh = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xdc2626,
    emissiveIntensity: 0.7,
    roughness: 0.35,
  });

  /**
   * Builds the Player Hero model
   */
  public static createPlayer(): {
    group: THREE.Group;
    weaponGroup: THREE.Group;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
  } {
    const group = new THREE.Group();
    group.name = 'player_hero';

    // 1. Torso
    const torsoGeo = new THREE.CylinderGeometry(0.3, 0.22, 0.7, 7);
    const torso = new THREE.Mesh(torsoGeo, this.matDarkSteel);
    torso.position.y = 0.95;
    torso.castShadow = true;
    group.add(torso);

    // 2. Belt & Pauldrons
    const beltGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 7);
    const belt = new THREE.Mesh(beltGeo, this.matCrimsonGaze);
    belt.position.y = 0.65;
    group.add(belt);

    const pauldronGeo = new THREE.BoxGeometry(0.22, 0.18, 0.22);
    const pLeft = new THREE.Mesh(pauldronGeo, this.matDarkSteel);
    pLeft.position.set(-0.38, 1.25, 0);
    pLeft.rotation.z = 0.2;
    group.add(pLeft);

    const pRight = new THREE.Mesh(pauldronGeo, this.matDarkSteel);
    pRight.position.set(0.38, 1.25, 0);
    pRight.rotation.z = -0.2;
    group.add(pRight);

    // 3. Helmet & Visor
    const helmGeo = new THREE.BoxGeometry(0.32, 0.35, 0.35);
    const helm = new THREE.Mesh(helmGeo, this.matDarkSteel);
    helm.position.y = 1.48;
    helm.castShadow = true;
    group.add(helm);

    const visorGeo = new THREE.BoxGeometry(0.26, 0.08, 0.1);
    const visor = new THREE.Mesh(visorGeo, this.matCrimsonGaze);
    visor.position.set(0, 1.46, 0.16);
    group.add(visor);

    // 4. Cape
    const capeGeo = new THREE.PlaneGeometry(0.5, 0.9);
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x880815,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const cape = new THREE.Mesh(capeGeo, capeMat);
    cape.position.set(0, 0.9, -0.2);
    cape.rotation.x = 0.15;
    group.add(cape);

    // 5. Legs
    const legGeo = new THREE.CylinderGeometry(0.1, 0.08, 0.6, 6);
    const leftLeg = new THREE.Mesh(legGeo, this.matDarkSteel);
    leftLeg.position.set(-0.16, 0.3, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, this.matDarkSteel);
    rightLeg.position.set(0.16, 0.3, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    // 6. Weapon (Dark-Crimson Blade)
    const weaponGroup = new THREE.Group();
    weaponGroup.position.set(0.42, 0.95, 0.2);

    const hiltGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6);
    const hilt = new THREE.Mesh(hiltGeo, this.matDarkSteel);
    hilt.position.y = -0.15;
    weaponGroup.add(hilt);

    const guardGeo = new THREE.BoxGeometry(0.28, 0.06, 0.08);
    const guard = new THREE.Mesh(guardGeo, this.matCrimsonGaze);
    weaponGroup.add(guard);

    const bladeGeo = new THREE.BoxGeometry(0.1, 1.1, 0.04);
    const blade = new THREE.Mesh(bladeGeo, this.matObsidian);
    blade.position.y = 0.6;
    weaponGroup.add(blade);

    // Glowing crimson cutting edge
    const edgeGeo = new THREE.BoxGeometry(0.03, 1.12, 0.05);
    const edge = new THREE.Mesh(edgeGeo, this.matCrimsonGaze);
    edge.position.set(0.05, 0.6, 0);
    weaponGroup.add(edge);

    group.add(weaponGroup);

    // Contact shadow
    const shadowGeo = new THREE.CircleGeometry(0.5, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return { group, weaponGroup, leftLeg, rightLeg };
  }

  /**
   * Builds Kostlivý Kai (Skeletal Kai companion)
   */
  public static createKai(): {
    group: THREE.Group;
    swordGroup: THREE.Group;
  } {
    const group = new THREE.Group();
    group.name = 'skeletal_kai';

    // 1. Ribcage & Spines
    const ribGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.65, 6);
    const rib = new THREE.Mesh(ribGeo, this.matBone);
    rib.position.y = 0.95;
    rib.castShadow = true;
    group.add(rib);

    // 2. Skeletal Skull
    const skullGeo = new THREE.BoxGeometry(0.28, 0.32, 0.32);
    const skull = new THREE.Mesh(skullGeo, this.matBone);
    skull.position.y = 1.48;
    group.add(skull);

    // Glowing ethereal eyes
    const eyeGeo = new THREE.SphereGeometry(0.04, 6, 6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.07, 1.5, 0.16);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.07, 1.5, 0.16);
    group.add(eyeL);
    group.add(eyeR);

    // 3. Dark Pauldrons & Shoulder Bones
    const boneShGeo = new THREE.ConeGeometry(0.12, 0.35, 5);
    const shL = new THREE.Mesh(boneShGeo, this.matObsidian);
    shL.position.set(-0.35, 1.3, 0);
    shL.rotation.z = 0.5;
    const shR = new THREE.Mesh(boneShGeo, this.matObsidian);
    shR.position.set(0.35, 1.3, 0);
    shR.rotation.z = -0.5;
    group.add(shL);
    group.add(shR);

    // 4. Kai's Greatsword (Černě temné a rudé ostří)
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0.45, 0.95, 0.15);

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 5), this.matDarkSteel);
    hilt.position.y = -0.2;
    swordGroup.add(hilt);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.08), this.matObsidian);
    swordGroup.add(cross);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.04), this.matObsidian);
    blade.position.y = 0.72;
    swordGroup.add(blade);

    const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.37, 0.06), this.matCrimsonGaze);
    bladeEdge.position.set(0.06, 0.72, 0);
    swordGroup.add(bladeEdge);

    group.add(swordGroup);

    // Shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return { group, swordGroup };
  }

  /**
   * Builds the Rudo-fialový Titán (Fused Dual-Element T-Rex Titan)
   */
  public static createTitan(): {
    group: THREE.Group;
    head: THREE.Group;
    jaw: THREE.Mesh;
    tail: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    fireNode: THREE.Vector3;
    plasmaNode: THREE.Vector3;
  } {
    const group = new THREE.Group();
    group.name = 'titan_rex';

    // 1. Massive Skeletal Torso
    const bodyGeo = new THREE.ConeGeometry(1.6, 4.2, 8);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x221426,
      roughness: 0.6,
      metalness: 0.3,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.rotation.x = Math.PI / 2 + 0.2;
    body.position.set(0, 2.7, 0);
    body.castShadow = true;
    group.add(body);

    // Visible Skeletal Ribcage (Bones wrapping torso)
    for (let r = 0; r < 5; r++) {
      const ribZ = -0.8 + r * 0.45;
      const ribArcGeo = new THREE.TorusGeometry(1.35 - r * 0.05, 0.09, 6, 12, Math.PI * 0.85);

      // Left rib: dripping with blood-crimson flesh
      const ribL = new THREE.Mesh(ribArcGeo, this.matBleedingFlesh);
      ribL.position.set(0, 2.9, ribZ);
      ribL.rotation.y = Math.PI / 2;
      ribL.rotation.z = -0.3;
      group.add(ribL);

      // Right rib: glowing with violet bone necrosis
      const ribR = new THREE.Mesh(ribArcGeo, this.matVioletBone);
      ribR.position.set(0, 2.9, ribZ);
      ribR.rotation.y = -Math.PI / 2;
      ribR.rotation.z = 0.3;
      group.add(ribR);
    }

    // 2. Spiked Back Ridge (Dual-Element: Left Red Fire, Right Violet Plasma)
    const ridgeCount = 6;
    for (let i = 0; i < ridgeCount; i++) {
      const z = -1.2 + i * 0.55;
      const spikeGeo = new THREE.ConeGeometry(0.2, 0.65, 4);

      // Red fire spike (left) - blood bleeding
      const spikeRed = new THREE.Mesh(spikeGeo, this.matBloodFire);
      spikeRed.position.set(-0.25, 3.5, z);
      spikeRed.rotation.z = 0.35;
      group.add(spikeRed);

      // Violet plasma spike (right) - violet bone
      const spikeViolet = new THREE.Mesh(spikeGeo, this.matVioletPlasma);
      spikeViolet.position.set(0.25, 3.5, z);
      spikeViolet.rotation.z = -0.35;
      group.add(spikeViolet);
    }

    // Bleeding blood veins dripping along spine
    const bloodDripGeo = new THREE.CylinderGeometry(0.04, 0.08, 0.6, 5);
    for (let b = 0; b < 4; b++) {
      const drip = new THREE.Mesh(bloodDripGeo, this.matBleedingFlesh);
      drip.position.set(-0.55, 2.6 - b * 0.1, -0.6 + b * 0.4);
      group.add(drip);

      const plasmaVein = new THREE.Mesh(bloodDripGeo, this.matVioletPlasma);
      plasmaVein.position.set(0.55, 2.6 - b * 0.1, -0.6 + b * 0.4);
      group.add(plasmaVein);
    }

    // 3. Saddle on back (Where Player & Kai ride)
    const saddleGeo = new THREE.BoxGeometry(0.85, 0.2, 1.2);
    const saddle = new THREE.Mesh(saddleGeo, this.matDarkSteel);
    saddle.position.set(0, 3.65, -0.1);
    group.add(saddle);

    // 4. Articulated Head & Jaws
    const head = new THREE.Group();
    head.position.set(0, 3.8, 1.9);

    const skullGeo = new THREE.BoxGeometry(1.1, 1.1, 1.8);
    const skull = new THREE.Mesh(skullGeo, bodyMat);
    skull.position.set(0, 0.2, 0.6);
    head.add(skull);

    // Left eye (Fiery Red)
    const eyeRed = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), this.matBloodFire);
    eyeRed.position.set(-0.58, 0.45, 0.4);
    head.add(eyeRed);

    // Right eye (Violet Plasma)
    const eyeViolet = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), this.matVioletPlasma);
    eyeViolet.position.set(0.58, 0.45, 0.4);
    head.add(eyeViolet);

    // Horns
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 4), this.matBloodFire);
    hornL.position.set(-0.45, 0.9, 0.3);
    hornL.rotation.x = -0.3;
    hornL.rotation.z = 0.3;
    head.add(hornL);

    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 4), this.matVioletPlasma);
    hornR.position.set(0.45, 0.9, 0.3);
    hornR.rotation.x = -0.3;
    hornR.rotation.z = -0.3;
    head.add(hornR);

    // Lower Jaw
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 1.4), bodyMat);
    jaw.position.set(0, -0.4, 0.7);
    head.add(jaw);

    // Teeth
    const teethGeo = new THREE.ConeGeometry(0.06, 0.22, 4);
    for (let t = -3; t <= 3; t++) {
      const tooth = new THREE.Mesh(teethGeo, this.matBone);
      tooth.position.set(t * 0.12, -0.18, 1.1);
      tooth.rotation.x = Math.PI;
      head.add(tooth);
    }

    group.add(head);

    // 5. Tail
    const tail = new THREE.Group();
    tail.position.set(0, 2.6, -1.9);
    const tailSeg1 = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.2, 6), bodyMat);
    tailSeg1.rotation.x = -Math.PI / 2 + 0.1;
    tailSeg1.position.z = -1.0;
    tail.add(tailSeg1);

    const tailSpike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 4), this.matObsidian);
    tailSpike.rotation.x = -Math.PI / 2;
    tailSpike.position.z = -2.1;
    tail.add(tailSpike);

    group.add(tail);

    // 6. Powerful Legs & Talons
    const createLeg = (isLeft: boolean) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(isLeft ? -1.15 : 1.15, 2.4, -0.2);

      // Thigh
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 1.5, 6), bodyMat);
      thigh.position.y = -0.7;
      thigh.rotation.x = -0.2;
      legGroup.add(thigh);

      // Shin
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 1.4, 6), bodyMat);
      shin.position.set(0, -1.8, 0.2);
      shin.rotation.x = 0.3;
      legGroup.add(shin);

      // Clawed Foot
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.25, 0.9), this.matObsidian);
      foot.position.set(0, -2.4, 0.35);
      legGroup.add(foot);

      return legGroup;
    };

    const leftLeg = createLeg(true);
    const rightLeg = createLeg(false);
    group.add(leftLeg);
    group.add(rightLeg);

    // Shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    const fireNode = new THREE.Vector3(-0.4, 3.8, 3.2);
    const plasmaNode = new THREE.Vector3(0.4, 3.8, 3.2);

    return { group, head, jaw, tail, leftLeg, rightLeg, fireNode, plasmaNode };
  }

  /**
   * Builds an ally Raptor Hunter
   */
  public static createRaptor(colorVariant = 0x2e4a38): {
    group: THREE.Group;
    head: THREE.Group;
    tail: THREE.Group;
  } {
    const group = new THREE.Group();
    group.name = 'raptor_ally';

    const skinMat = new THREE.MeshStandardMaterial({
      color: colorVariant,
      roughness: 0.65,
    });

    // Body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 6), skinMat);
    body.rotation.x = Math.PI / 2 + 0.15;
    body.position.set(0, 0.75, 0);
    body.castShadow = true;
    group.add(body);

    // Head
    const head = new THREE.Group();
    head.position.set(0, 0.95, 0.65);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.55), skinMat);
    snout.position.set(0, 0.1, 0.25);
    head.add(snout);

    // Eye
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 5), this.matCrimsonGaze);
    eye.position.set(0.14, 0.15, 0.15);
    head.add(eye);
    group.add(head);

    // Tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.75, -0.6);
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.2, 5), skinMat);
    tailMesh.rotation.x = -Math.PI / 2;
    tailMesh.position.z = -0.6;
    tail.add(tailMesh);
    group.add(tail);

    // Legs
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.7, 5), skinMat);
    legL.position.set(-0.25, 0.35, 0);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.7, 5), skinMat);
    legR.position.set(0.25, 0.35, 0);
    group.add(legL);
    group.add(legR);

    // Shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return { group, head, tail };
  }

  /**
   * Builds Pekelný tyran Azrak (The Nether Fortress Tyrant Boss)
   */
  public static createAzrak(): {
    group: THREE.Group;
    halberd: THREE.Group;
    wingLeft: THREE.Group;
    wingRight: THREE.Group;
    head: THREE.Group;
  } {
    const group = new THREE.Group();
    group.name = 'boss_azrak';

    // 1. Demonic Torso with lava veins
    const torsoGeo = new THREE.CylinderGeometry(0.7, 0.45, 1.6, 7);
    const torso = new THREE.Mesh(torsoGeo, this.matObsidian);
    torso.position.y = 2.1;
    torso.castShadow = true;
    group.add(torso);

    // Lava chest emblem
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.15), this.matLava);
    chestPlate.position.set(0, 2.2, 0.38);
    group.add(chestPlate);

    // 2. Horned Head
    const head = new THREE.Group();
    head.position.set(0, 3.2, 0);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.75, 0.65), this.matObsidian);
    head.add(skull);

    // Burning demon eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0044 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
    eyeL.position.set(-0.18, 0.05, 0.34);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
    eyeR.position.set(0.18, 0.05, 0.34);
    head.add(eyeL);
    head.add(eyeR);

    // Massive curved horns
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.4, 5), this.matBloodFire);
    hornL.position.set(-0.4, 0.6, -0.1);
    hornL.rotation.z = 0.6;
    hornL.rotation.x = -0.3;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.4, 5), this.matBloodFire);
    hornR.position.set(0.4, 0.6, -0.1);
    hornR.rotation.z = -0.6;
    hornR.rotation.x = -0.3;
    head.add(hornL);
    head.add(hornR);

    group.add(head);

    // 3. Wings
    const createWing = (isLeft: boolean) => {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(isLeft ? -0.55 : 0.55, 2.6, -0.3);

      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 2.4, 5), this.matObsidian);
      bone.position.set(isLeft ? -0.9 : 0.9, 0.8, 0);
      bone.rotation.z = isLeft ? 0.9 : -0.9;
      wingGroup.add(bone);

      const webMat = new THREE.MeshStandardMaterial({
        color: 0x581c25,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
        roughness: 0.7,
      });
      const web = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), webMat);
      web.position.set(isLeft ? -0.9 : 0.9, 0.5, 0.05);
      web.rotation.z = isLeft ? 0.4 : -0.4;
      wingGroup.add(web);

      return wingGroup;
    };

    const wingLeft = createWing(true);
    const wingRight = createWing(false);
    group.add(wingLeft);
    group.add(wingRight);

    // 4. Legs
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.18, 1.4, 6), this.matObsidian);
    legL.position.set(-0.42, 0.7, 0);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.18, 1.4, 6), this.matObsidian);
    legR.position.set(0.42, 0.7, 0);
    group.add(legL);
    group.add(legR);

    // 5. Massive Nether Halberd
    const halberd = new THREE.Group();
    halberd.position.set(0.95, 2.0, 0.4);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.8, 6), this.matDarkSteel);
    halberd.add(shaft);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.2, 0.06), this.matBloodFire);
    blade.position.set(0.35, 1.4, 0);
    halberd.add(blade);

    group.add(halberd);

    // Contact shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return { group, halberd, wingLeft, wingRight, head };
  }

  /**
   * Builds Nether Fiend enemy
   */
  public static createNetherFiend(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'nether_fiend';

    // Core body (larger scale)
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.5), this.matObsidian);
    body.position.y = 0.9;
    body.castShadow = true;
    group.add(body);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 1.52), this.matLava);
    core.position.y = 0.9;
    group.add(core);

    // Head
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 5), this.matObsidian);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 1.1, 1.0);
    group.add(head);

    // Glowing Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0033 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 5, 5), eyeMat);
    eyeL.position.set(-0.25, 1.15, 1.1);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 5, 5), eyeMat);
    eyeR.position.set(0.25, 1.15, 1.1);
    group.add(eyeL);
    group.add(eyeR);

    // Spikes
    for (let s = -1; s <= 1; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 4), this.matBloodFire);
      spike.position.set(s * 0.35, 1.5, -0.2);
      group.add(spike);
    }

    // Four Legs
    const legGeo = new THREE.CylinderGeometry(0.12, 0.08, 0.8, 5);
    const offsets = [
      [-0.55, 0.4, 0.5],
      [0.55, 0.4, 0.5],
      [-0.55, 0.4, -0.5],
      [0.55, 0.4, -0.5],
    ];
    for (const [lx, ly, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, this.matObsidian);
      leg.position.set(lx, ly, lz);
      group.add(leg);
    }

    // Shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.1, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return group;
  }

  /**
   * Builds Nether Gargoyle enemy
   */
  public static createGargoyle(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'nether_gargoyle';

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.7, 5), stoneMat);
    body.position.y = 1.2;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), stoneMat);
    head.position.set(0, 1.65, 0.1);
    group.add(head);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 4, 4), this.matVioletPlasma);
    eyeL.position.set(-0.08, 1.68, 0.22);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 4, 4), this.matVioletPlasma);
    eyeR.position.set(0.08, 1.68, 0.22);
    group.add(eyeL);
    group.add(eyeR);

    // Wings
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x334155, side: THREE.DoubleSide });
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.7), wingMat);
    wingL.position.set(-0.5, 1.4, -0.1);
    wingL.rotation.y = 0.4;
    const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.7), wingMat);
    wingR.position.set(0.5, 1.4, -0.1);
    wingR.rotation.y = -0.4;
    group.add(wingL);
    group.add(wingR);

    return group;
  }

  /**
   * Builds the Throne of Bones (Trůn kosti) with Crown of the Infinite King
   */
  public static createThrone(): {
    group: THREE.Group;
    crown: THREE.Group;
    throneZone: THREE.Vector3;
    seatPos: THREE.Vector3;
  } {
    const group = new THREE.Group();
    group.name = 'throne_of_bones';

    // 1. Stepped Dais of Skulls & Bone Basalt
    const stepsCount = 4;
    for (let i = 0; i < stepsCount; i++) {
      const stepWidth = 6.4 - i * 1.0;
      const stepDepth = 5.2 - i * 0.8;
      const stepHeight = 0.38;
      const stepGeo = new THREE.BoxGeometry(stepWidth, stepHeight, stepDepth);
      const stepMat = i % 2 === 0 ? this.matBone : this.matObsidian;
      const step = new THREE.Mesh(stepGeo, stepMat);
      step.position.set(0, i * stepHeight + stepHeight / 2, -i * 0.4);
      step.receiveShadow = true;
      group.add(step);

      // Skull stones embedded along step edges
      for (let s = -2; s <= 2; s++) {
        if (s !== 0) {
          const skullDeco = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), this.matVioletBone);
          skullDeco.position.set(s * (stepWidth / 5.2), i * stepHeight + stepHeight + 0.12, (stepDepth / 2) - 0.2 - i * 0.4);
          group.add(skullDeco);
        }
      }
    }

    const platformY = stepsCount * 0.38;

    // 2. The Bone Throne Seat
    const seatGeo = new THREE.BoxGeometry(2.0, 0.65, 1.6);
    const seat = new THREE.Mesh(seatGeo, this.matBone);
    seat.position.set(0, platformY + 0.32, -1.8);
    group.add(seat);

    // Giant Dragon Vertebrae Backrest
    const backGeo = new THREE.BoxGeometry(2.2, 3.8, 0.45);
    const back = new THREE.Mesh(backGeo, this.matBone);
    back.position.set(0, platformY + 2.1, -2.4);
    group.add(back);

    // Colossal Horned Demon Skull crowning the Throne of Bones
    const crownSkull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.8), this.matObsidian);
    crownSkull.position.set(0, platformY + 4.3, -2.4);
    group.add(crownSkull);

    const skullHorns = [
      [-0.7, platformY + 4.9, -2.4, 0.5],
      [0.7, platformY + 4.9, -2.4, -0.5],
    ];
    for (const [hx, hy, hz, rz] of skullHorns) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.6, 5), this.matBloodFire);
      horn.position.set(hx, hy, hz);
      horn.rotation.z = rz;
      group.add(horn);
    }

    // Flanking Dragon Rib Arches embracing the seat
    for (let r = 0; r < 4; r++) {
      const ribZ = -1.2 - r * 0.45;
      const arcGeo = new THREE.TorusGeometry(1.6 - r * 0.1, 0.12, 6, 14, Math.PI * 0.7);

      const ribL = new THREE.Mesh(arcGeo, this.matVioletBone);
      ribL.position.set(-1.1, platformY + 1.2, ribZ);
      ribL.rotation.y = 0.3;
      ribL.rotation.z = -0.4;
      group.add(ribL);

      const ribR = new THREE.Mesh(arcGeo, this.matBleedingFlesh);
      ribR.position.set(1.1, platformY + 1.2, ribZ);
      ribR.rotation.y = -0.3;
      ribR.rotation.z = 0.4;
      group.add(ribR);
    }

    // 3. Crown of the Infinite King (Koruna věčnosti) - Hovering above the throne
    const crown = new THREE.Group();
    crown.position.set(0, platformY + 2.3, -1.8);

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.09, 8, 24), this.matGoldCrown);
    baseRing.rotation.x = Math.PI / 2;
    crown.add(baseRing);

    for (let p = 0; p < 6; p++) {
      const angle = (p / 6) * Math.PI * 2;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 4), this.matGoldCrown);
      peak.position.set(Math.cos(angle) * 0.48, 0.22, Math.sin(angle) * 0.48);
      crown.add(peak);

      const jewelMat = p % 2 === 0 ? this.matBloodFire : this.matVioletPlasma;
      const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), jewelMat);
      jewel.position.set(Math.cos(angle) * 0.52, 0.12, Math.sin(angle) * 0.52);
      crown.add(jewel);
    }

    group.add(crown);

    const throneZone = new THREE.Vector3(0, platformY, -1.8);
    const seatPos = new THREE.Vector3(0, platformY + 0.65, -1.8);

    return { group, crown, throneZone, seatPos };
  }

  /**
   * Builds a Violet Skeleton (Fialová kostra - Azrak's skeletal vanguard)
   */
  public static createVioletSkeleton(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'violet_skeleton';

    // 1. Ribcage & Spine in ethereal violet bone
    const ribGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.7, 6);
    const rib = new THREE.Mesh(ribGeo, this.matVioletBone);
    rib.position.y = 1.0;
    rib.castShadow = true;
    group.add(rib);

    // 2. Skeletal Skull
    const skullGeo = new THREE.BoxGeometry(0.3, 0.34, 0.32);
    const skull = new THREE.Mesh(skullGeo, this.matVioletBone);
    skull.position.y = 1.55;
    group.add(skull);

    // Glowing Violet Soulfire Eye Sockets
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd946ef });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 5), eyeMat);
    eyeL.position.set(-0.08, 1.58, 0.16);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 5), eyeMat);
    eyeR.position.set(0.08, 1.58, 0.16);
    group.add(eyeL);
    group.add(eyeR);

    // Bone Horns / Helmet Crest
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 4), this.matBloodFire);
    crest.position.set(0, 1.85, 0);
    group.add(crest);

    // 3. Legs
    const legGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.7, 5);
    const legL = new THREE.Mesh(legGeo, this.matVioletBone);
    legL.position.set(-0.16, 0.35, 0);
    const legR = new THREE.Mesh(legGeo, this.matVioletBone);
    legR.position.set(0.16, 0.35, 0);
    group.add(legL);
    group.add(legR);

    // 4. Serrated Bone Cleaver
    const weaponGroup = new THREE.Group();
    weaponGroup.position.set(0.4, 1.0, 0.2);

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), this.matDarkSteel);
    weaponGroup.add(hilt);

    const cleaver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.8, 0.04), this.matVioletPlasma);
    cleaver.position.y = 0.45;
    weaponGroup.add(cleaver);
    group.add(weaponGroup);

    // Shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    return group;
  }

  /**
   * Builds the Fortress Ruins & Volcanic Arena Environment
   */
  public static createEnvironment(): THREE.Group {
    const env = new THREE.Group();

    // 1. Terrain Ground
    const groundGeo = new THREE.PlaneGeometry(160, 160, 32, 32);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x18151c,
      roughness: 0.9,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    env.add(ground);

    // 2. Lava Channels & Cracks
    const lavaChannelGeo = new THREE.PlaneGeometry(12, 140);
    const lavaL = new THREE.Mesh(lavaChannelGeo, this.matLava);
    lavaL.rotation.x = -Math.PI / 2;
    lavaL.position.set(-28, 0.03, 0);
    env.add(lavaL);

    const lavaR = new THREE.Mesh(lavaChannelGeo, this.matLava);
    lavaR.rotation.x = -Math.PI / 2;
    lavaR.position.set(28, 0.03, 0);
    env.add(lavaR);

    // 3. Perimeter Basalt Cliffs & Ruined Pillars
    const pillarCount = 24;
    const pillarGeo = new THREE.CylinderGeometry(1.2, 1.8, 8, 7);
    for (let i = 0; i < pillarCount; i++) {
      const angle = (i / pillarCount) * Math.PI * 2;
      const radius = 48 + (i % 3) * 6;
      const pillar = new THREE.Mesh(pillarGeo, this.matObsidian);
      pillar.position.set(Math.cos(angle) * radius, 4, Math.sin(angle) * radius);
      pillar.rotation.y = (i * 0.5);
      pillar.rotation.z = (Math.random() - 0.5) * 0.15;
      pillar.castShadow = true;
      env.add(pillar);

      // Add a blazing fire pot atop some pillars
      if (i % 3 === 0) {
        const brazier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.8, 0.8, 6), this.matDarkSteel);
        brazier.position.set(pillar.position.x, 8.4, pillar.position.z);
        env.add(brazier);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 5), this.matBloodFire);
        flame.position.set(pillar.position.x, 9.4, pillar.position.z);
        env.add(flame);
      }
    }

    // 4. Fortress Gate Archway
    const archPillarL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12, 2.4), this.matObsidian);
    archPillarL.position.set(-8, 6, 32);
    env.add(archPillarL);

    const archPillarR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12, 2.4), this.matObsidian);
    archPillarR.position.set(8, 6, 32);
    env.add(archPillarR);

    const archLintel = new THREE.Mesh(new THREE.BoxGeometry(20, 2.4, 2.6), this.matObsidian);
    archLintel.position.set(0, 12, 32);
    env.add(archLintel);

    return env;
  }
}
