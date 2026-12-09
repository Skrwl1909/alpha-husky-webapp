/** Pin world_map_v_three_native and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="decd101a076e8e3b93af6180ab89e63ba3672199", TREE="698a25847a6beedebf3cd98c19a46dcca704d226";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_world_map_v_three_native_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_early_access_provenance.mjs */";
const approved={
  ".github/workflows/first-session-closure-v1.yml": [
    "M",
    "fd3bf85167d28e87ff0c3aff8add96a30ad38a56"
  ],
  "docs/world-map-v3-release-rc1.md": [
    "A",
    "d0df0d9c25ec67b41c50f26d8b0438f0ff0360ae"
  ],
  "docs/world-map-v3-runtime.sha256": [
    "A",
    "25e231da05ea7dd735f390a99cc8208d16f7d28a"
  ],
  "index.html": [
    "M",
    "bd4b07cf075bf7c8147b7bbbfa253f4f518e96c5"
  ],
  "js/map_sections_v2.js": [
    "M",
    "ae5908586d2f1a64d8a663167c78324d0bd434c3"
  ],
  "tools/verify_first_session_atlas_map_browser.mjs": [
    "M",
    "9ee07dfe1ed8116ef2bffef32bb37b65634b2563"
  ],
  "tools/verify_world_map_v3_game_session.mjs": [
    "A",
    "6dfb3733b8d998d259fa5082f48651fe6c3e6c48"
  ],
  "tools/verify_world_map_v3_native_browser.mjs": [
    "A",
    "45288975955e8d66138748547214a07faf9dffd8"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/motion-day.webp": [
    "A",
    "09b74471d3debbcab0208f94b68932f8742a907e"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/motion-night.webp": [
    "A",
    "bce5623264db3f61433866b02d657a02f4e6bfa5"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/motion.json": [
    "A",
    "43c4a38644e5222ec7d3309444a01df557a50a13"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-010.webp": [
    "A",
    "a6acb2b85143d21f485db7a7edb43c40b88e05f5"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-025.webp": [
    "A",
    "c1ecab23c352ef009b79c03f898ceca33b20382a"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-040.webp": [
    "A",
    "22b078dd75c91908b2ccda1ecef20f92e691b06a"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-055.webp": [
    "A",
    "017402e07502500c31bd215f1a5f5082a3dd77db"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-070.webp": [
    "A",
    "5f7608c0c1c1341d465509c3c0bd4b5d2d52b8db"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-085.webp": [
    "A",
    "15e08cd765daa280794dfae20b674d7ea27215cf"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-100.webp": [
    "A",
    "714de8815f42f0f2dbb8837d83b6f3cfe6b94323"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-115.webp": [
    "A",
    "e805578885bf0cc2f6099212877f817ff2df7a51"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-130.webp": [
    "A",
    "d624b13b4901b2932956a47fa4f1568a9bfa3d2f"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-145.webp": [
    "A",
    "e56140b23eaf21fb5f5289a9b47d473d8c56a79f"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-160.webp": [
    "A",
    "39ce00dc80368cda9ee4edcc48f1b5be7928e7b9"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-175.webp": [
    "A",
    "610df738bc3d1796f675363271395e28cd817c86"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-190.webp": [
    "A",
    "bb8a5e1cef1959f3be4459099e82bebf105ac634"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-205.webp": [
    "A",
    "a61969860af9cc73c9603757a52cdd2cb62a152e"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-220.webp": [
    "A",
    "6820be3bb77460ceece0736eb6e14545994f2859"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-235.webp": [
    "A",
    "e3691607ec7c310f8a0729a3cc6625041883383b"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-250.webp": [
    "A",
    "36b6c7ca87cef8c1524ae471fdcba4a4fd5a840f"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-265.webp": [
    "A",
    "e8fa56acbb7ab23f606c77f7c42d73a228861b61"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-280.webp": [
    "A",
    "7856325f0ee1a4a41bc1decc980fa30276f08477"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-295.webp": [
    "A",
    "a43bef36424a2f8b952a886084555ebfe9c467ac"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-310.webp": [
    "A",
    "d719ea27ce724e5f23ef15d8982c1be69ecc85fb"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-325.webp": [
    "A",
    "6dd33df513ff613d518cfbb70558ffd0240c6bf8"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-340.webp": [
    "A",
    "7ddb6b47506453596d709754b7a4b4a094965227"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/night-355.webp": [
    "A",
    "4cae0c39db238a1876bb986b8dba3c05f9d9b69b"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/scene.json": [
    "A",
    "c7b3c9caac296fcb34e4f2045c129659aa26f582"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-010.webp": [
    "A",
    "aebb1366ad2fd6f76479980908b642012b9b4d9d"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-025.webp": [
    "A",
    "011d85abc791cbff1a1286225668b7a4466785a0"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-040.webp": [
    "A",
    "10d363f4d58f3daba5d59488ebf4c761ead5131c"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-055.webp": [
    "A",
    "1b7d90bd594b5480204f98f52ae94cabaf10c0ba"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-070.webp": [
    "A",
    "ce39f4540e5d8aa0d7d127c6cbc7b85dcca54383"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-085.webp": [
    "A",
    "478beea765703cc9c337d4c461d5bba3bb84e7bb"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-100.webp": [
    "A",
    "1a2627432ca4966a8d48ec42cb9fb9ecf1fda2f3"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-115.webp": [
    "A",
    "6c363193908fe5e6aafec0e78ccc36c743de5a3f"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-130.webp": [
    "A",
    "4bf9f9526a7161331331660fa94ed769616afab4"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-145.webp": [
    "A",
    "1ccf8c3dfd0439694cd47c9ed1c20ee7ac72e9a8"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-160.webp": [
    "A",
    "7b4f1f74b787e72d3af37e793ffde22565828472"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-175.webp": [
    "A",
    "d97bba5e3860cd750021b0cde59fe8bdefa35991"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-190.webp": [
    "A",
    "c00a733b1245c6f72b9a367b2e9e1dd0a4a6f8c7"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-205.webp": [
    "A",
    "6819bec62c9016e142db8d3cf78d539e8074d63d"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-220.webp": [
    "A",
    "e1b0409e24c1d846127dcdc009ac0de43085e6ee"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-235.webp": [
    "A",
    "b249710c4d0a84ce1cc0435acb2e327f0305a6e5"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-250.webp": [
    "A",
    "32186ae907d5430f1120f9323c68c12324061795"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-265.webp": [
    "A",
    "20e2ca76009643b9436ade74bd1e722f542b112b"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-280.webp": [
    "A",
    "3b03625ffb246930ac852641d0a75878ffe89bff"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-295.webp": [
    "A",
    "0acc4455a42cd94f3765530ca4ddc7fe8e95aeed"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-310.webp": [
    "A",
    "955265b2a8128ff9d441db32f31e97bc72a22ce8"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-325.webp": [
    "A",
    "faabeb5adb2c523894efd54edbff46e0795a0df8"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-340.webp": [
    "A",
    "58127db705762ea6084bd56039fe755a00a52f3f"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/view-355.webp": [
    "A",
    "fc0d540b500e1fe77b0c7cc161ce2a075e3ef6f8"
  ],
  "world-map-v3/24v-rc1/assets/blackglass_reach/views.json": [
    "A",
    "e52b19f228b33022e53e2bff41b0c065b0be4498"
  ],
  "world-map-v3/24v-rc1/assets/citadel/motion-day.webp": [
    "A",
    "4cd747139fb8f034539800f7fba79985bf109ea4"
  ],
  "world-map-v3/24v-rc1/assets/citadel/motion-night.webp": [
    "A",
    "23d62f4b5f546b3978e3be776b0298172493757b"
  ],
  "world-map-v3/24v-rc1/assets/citadel/motion.json": [
    "A",
    "43c4a38644e5222ec7d3309444a01df557a50a13"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-010.webp": [
    "A",
    "33a742d4f9cbb6825caa2fea6b6c900c34d26905"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-025.webp": [
    "A",
    "2caca1be3b679efaccbbf1b6e29bac46547aac54"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-040.webp": [
    "A",
    "136eaefdb349015375106dc9a83995bb7387cf22"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-055.webp": [
    "A",
    "4144e426115b4eaa2df0d0b99d06cdf5922c2681"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-070.webp": [
    "A",
    "343a6ad3a1e88e251fd8e664ebf5fe6cd93fcff4"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-085.webp": [
    "A",
    "2b9f409fcb9b8bff80745435249582565d96df94"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-100.webp": [
    "A",
    "dd722be28c34a1b0a2af31a86fdaf0902a26dfe6"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-115.webp": [
    "A",
    "a6cb99b51bb5ce661f9b4c4a54c41f3ce4758d62"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-130.webp": [
    "A",
    "c76f2522ec362ee5ceb0781d26849086608ccfaf"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-145.webp": [
    "A",
    "7fc449b1983091827f714d6125572fe3a24deca4"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-160.webp": [
    "A",
    "fab9561b33c00558750bc37fde103a79f9e90218"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-175.webp": [
    "A",
    "d5156b3ed806ad8f0eb1ee3d12d2d45dc11aa6a6"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-190.webp": [
    "A",
    "3245fcb8f259d57c8bbabf99422b5d51146db1b3"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-205.webp": [
    "A",
    "521ee1071162cc683759b65547d1e20a2eb7d9a2"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-220.webp": [
    "A",
    "21bb81d5b5cddfb5a57628bd5f60dc849036ed14"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-235.webp": [
    "A",
    "8fedcf7c8e0a63285746c39d94a65ffce9fd7aa5"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-250.webp": [
    "A",
    "1d3cc5b3bffe06c0177b1b50d22cf13551c61e46"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-265.webp": [
    "A",
    "ea988586f93a3f38a32834eec4d4535b95e359ae"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-280.webp": [
    "A",
    "197ea70223c7300a932d73568ca4018f919b87d2"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-295.webp": [
    "A",
    "a750971b21814377de7204e682785e7d4945ef97"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-310.webp": [
    "A",
    "b70cd0c004825dcb2bc09e453bc337448f7d78df"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-325.webp": [
    "A",
    "ad2a99606a76b492bddc5aa297c0fad1885b0442"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-340.webp": [
    "A",
    "12156e96fb83012fab9bf2c7e431b8660579a5c9"
  ],
  "world-map-v3/24v-rc1/assets/citadel/night-355.webp": [
    "A",
    "3532d861aa671560d0a9d336e4b8f22ff230aec5"
  ],
  "world-map-v3/24v-rc1/assets/citadel/scene.json": [
    "A",
    "956554bb0931a552b7f049f23536e7398c3d59c5"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-010.webp": [
    "A",
    "26b075b42d9e7b06630e5635d10e098c0ce364fe"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-025.webp": [
    "A",
    "957d5c3335e9e91106076aa4b556e2725c84bc42"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-040.webp": [
    "A",
    "6c269658b5b67fa73df4f0ffcadeb55331758e69"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-055.webp": [
    "A",
    "325737b23789d45408ceafe0db61ccf24de9af0b"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-070.webp": [
    "A",
    "c732128494d597e491c615e22ab1887e95f0949f"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-085.webp": [
    "A",
    "a05212e853d1a111246c35ed23d23a59c6222385"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-100.webp": [
    "A",
    "32d056caed22ecc169a983c00e75826a499f5bf0"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-115.webp": [
    "A",
    "ff0506d773f8dba1e2f5259993a1b9d52ce6cfd5"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-130.webp": [
    "A",
    "f1e6ad2829dd9d7fadd3ff887cf7e28bb4ad7771"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-145.webp": [
    "A",
    "01765217451943213a2f9806077f0e82d7991bdf"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-160.webp": [
    "A",
    "93e31a1bd716dd7731f41f1d08ac3fc328ef7843"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-175.webp": [
    "A",
    "8f817108a5392ea4ef44c68e2ff7889d0fbce64b"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-190.webp": [
    "A",
    "6408c7cc749214bee5acfd0429475dd03d0bced9"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-205.webp": [
    "A",
    "a9bc000d7525c3a262511aeb86007ae7e88afcc2"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-220.webp": [
    "A",
    "036e525bec6c013608a22e522a02944b0f8264bc"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-235.webp": [
    "A",
    "33009b490a930a943dffdaf52e837eb9fe1c8605"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-250.webp": [
    "A",
    "08889b5d6caf0de1ae712c4ee688bcb34f5cba85"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-265.webp": [
    "A",
    "e771559d4e9f564be9c8d50701c1ea047cd845a5"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-280.webp": [
    "A",
    "f64572870125ecba7edcd3488277c9737d96dbf1"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-295.webp": [
    "A",
    "9869da98dd0abf6ed509beccce99accd2ad6c4a0"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-310.webp": [
    "A",
    "a8c12acc476b73d3bb9dbe89219770f8caef619d"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-325.webp": [
    "A",
    "aebbee0f1cf5ae815a909e35cfb20ab1f5afee50"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-340.webp": [
    "A",
    "a9c7a60e521055f51da51f778c2dc9c393edc284"
  ],
  "world-map-v3/24v-rc1/assets/citadel/view-355.webp": [
    "A",
    "95dbeaa922af9bb24b9c928390b6087a72be78d0"
  ],
  "world-map-v3/24v-rc1/assets/citadel/views.json": [
    "A",
    "ef77a2dbc0cabca201ab53215b0241bb21d29f8c"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/motion-day.webp": [
    "A",
    "6ca554adb49aa564327692b3016e2f7227f3262d"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/motion-night.webp": [
    "A",
    "286201a4ab3bd192fe911c1d965674bd138facde"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/motion.json": [
    "A",
    "43c4a38644e5222ec7d3309444a01df557a50a13"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-010.webp": [
    "A",
    "7f36b1babd9ed2f730a45b638a603e23ce6dba52"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-025.webp": [
    "A",
    "884100272d53662d2f9cfa7dad38926d670156bb"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-040.webp": [
    "A",
    "8ed7955d2d08d851a75ce34f67da78137e79e686"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-055.webp": [
    "A",
    "5d815941740c182f0aa90ff6dfef616a8e74e578"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-070.webp": [
    "A",
    "7e02a8231ce6c6a84e21e54dbe03388424fd1cf1"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-085.webp": [
    "A",
    "f46fee9f09f1ec94a2dbfa638cecea0253a965b4"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-100.webp": [
    "A",
    "35c4093674b0a0800bdf85e0e8e8529e873ddf04"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-115.webp": [
    "A",
    "9e103819c41dbed1d1226b5f6ea032ebefda7ef2"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-130.webp": [
    "A",
    "eb68e984bb56fedaeb88ebe678c67e833e1ec278"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-145.webp": [
    "A",
    "7ad9ea764d1457f7519975bd4b36d3cb64f74d3e"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-160.webp": [
    "A",
    "12d5f840b300f99a80c77daae41190c1bc1653df"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-175.webp": [
    "A",
    "5c6b2a6313eb109421404d534d5639fe5b899307"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-190.webp": [
    "A",
    "c7d94e48a7a907ed9a3e96d231c1b693f96f2e5d"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-205.webp": [
    "A",
    "fc94ad31c495e2e2101971f3d224a46a854bdd69"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-220.webp": [
    "A",
    "b1ff699c234870012e12bdedd2a41f731437916f"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-235.webp": [
    "A",
    "0b7768d610960031b34aaf7cbf5b2a705e3b7321"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-250.webp": [
    "A",
    "b331790bf91589733acb7876fbd3f7e6d2320ec2"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-265.webp": [
    "A",
    "73c02c5638d85cb969dbe9d75ba9b2b70ac857fe"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-280.webp": [
    "A",
    "297d70c4d2e0e3ba06594d1a480e2ef1beba1333"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-295.webp": [
    "A",
    "ec98229481d9b575c1be2a3e4d0238aeadcec7e2"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-310.webp": [
    "A",
    "07d3a4d76ae012c407610e5a321753bf9751be40"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-325.webp": [
    "A",
    "ff07dbd37943642c5be3ed126807985048f48ff7"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-340.webp": [
    "A",
    "16c7666f5180fe5c0121685cab3d8c70dd2a7db5"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/night-355.webp": [
    "A",
    "f60e92c445cfe6ce79d5333d58e538e20c813076"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/scene.json": [
    "A",
    "747c167ccedae0f4a10b4af8ea0006e2c9990400"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-010.webp": [
    "A",
    "f207c6bf2a1739b52cff8646a316a20d5f014d4d"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-025.webp": [
    "A",
    "b4a023790da92b81bef50c50d9f9c99b65cb66fa"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-040.webp": [
    "A",
    "dca29a583485fabd1d7f24a5a2395481c0e25e64"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-055.webp": [
    "A",
    "981ef040dc8aa1e55e7bc991f296e9c815f06903"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-070.webp": [
    "A",
    "6fc9a2d16edfad5642de01d149dd2d73b893a167"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-085.webp": [
    "A",
    "86610fc3aa1bc4a788776e78428af3f099d084f9"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-100.webp": [
    "A",
    "65403d98857985ca468ef565306c409043ab612d"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-115.webp": [
    "A",
    "648c2bad0f3eb5026a5a45f5ccf4b16f60e126ff"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-130.webp": [
    "A",
    "1b41b6fbfd466676ced200ced7ae03b2b71b94ca"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-145.webp": [
    "A",
    "50cd7033cee572e9c30dcd17e92079723b8fb079"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-160.webp": [
    "A",
    "bf352b2b921f797686eddd4a9256f55cad13445f"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-175.webp": [
    "A",
    "5922bde958f8fd6f21a22ab34ff0aaaaea2626de"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-190.webp": [
    "A",
    "f5b6c14ecd01f01c7d0d0c7b71f7b7e77797dab8"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-205.webp": [
    "A",
    "eba781c7932c02aee05a08a554b240a2b00ba080"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-220.webp": [
    "A",
    "4c7332dc01a480a0623c979d05029f30a0f72252"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-235.webp": [
    "A",
    "4cb6be1095e1e2592cdad7fae7aafd9129504287"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-250.webp": [
    "A",
    "2ec6566b7dbb7d8006a6272d5c5affa8ff374a44"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-265.webp": [
    "A",
    "ee8b7d341c922be6e4632ff3ddd610635f5cb4b8"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-280.webp": [
    "A",
    "c36af3fd0ac837c81b67a0fd54bf44154f6ec001"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-295.webp": [
    "A",
    "7e74317dba273fcb05c40310ca3dd65a1a6d93c4"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-310.webp": [
    "A",
    "05ffb2befcb33b966438d2578f87150ec371c8d2"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-325.webp": [
    "A",
    "7514d7e5cbeb33cad8020ec39a94d3da1403c199"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-340.webp": [
    "A",
    "d8c8ce2c119e2797c8a351ba92d908ef8b4d438d"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/view-355.webp": [
    "A",
    "825632821aadf2b6e854511d18cc179dc1fa7a19"
  ],
  "world-map-v3/24v-rc1/assets/iron_march/views.json": [
    "A",
    "4d448b5bb42a408401c9c35b5d59e13796faa2c2"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/motion-day.webp": [
    "A",
    "b33ad8c8c99311f94c946496a093d69c8c2f243d"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/motion-night.webp": [
    "A",
    "d12d2694a8cc27ccf5be4bd8f81e20742c9ce14d"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/motion.json": [
    "A",
    "43c4a38644e5222ec7d3309444a01df557a50a13"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-010.webp": [
    "A",
    "5c2638b8b7986f17fd0341da34581a2ce164ca7e"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-025.webp": [
    "A",
    "5b0b777daf492467ffaaa3fa1649ae29d3f5811f"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-040.webp": [
    "A",
    "6d74e03ac0dadfb060a10dde9f3a306e55781d25"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-055.webp": [
    "A",
    "9afacadab861ab7e769f68cd65a5e5c83d4730e1"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-070.webp": [
    "A",
    "abd2e669188a0d57255543f7e921a91bef93fb63"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-085.webp": [
    "A",
    "fb7cd88b039f7b6ff8523d25945f978b428b5db6"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-100.webp": [
    "A",
    "42e48fb26e8b869bccd2db904fb2a31c1f6591c9"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-115.webp": [
    "A",
    "f12f0dc07829838f8c69e13b65f8abed30836fa5"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-130.webp": [
    "A",
    "e7cce5f2f02ab21deefc8111f474888b3eafe91e"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-145.webp": [
    "A",
    "00a050f65dae17c2c07dde64d2ef3f2326c28c57"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-160.webp": [
    "A",
    "f7930686a88e0515e4fe084acf82acaec5531535"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-175.webp": [
    "A",
    "5afebecbdd52b17aff2b3946f11e7e331a907ef3"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-190.webp": [
    "A",
    "251a6e7b29c37bbb3022f4e950da3cb7eadf98e1"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-205.webp": [
    "A",
    "ec7a54504595ddf867a85da5d2711586f5936017"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-220.webp": [
    "A",
    "9544c1944ba75c8ba78e3f2d3547b361dc191efc"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-235.webp": [
    "A",
    "054a92a8f3e8888fb8428bc0824509077373ba70"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-250.webp": [
    "A",
    "47351c22bc1262151a4cc4c3ee90a9c1be59288b"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-265.webp": [
    "A",
    "e7308217d3de3587ff4911d3dcd1935feaaf1c1d"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-280.webp": [
    "A",
    "ad0fc9f746826ea714dae9fe8123fc592216e7fe"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-295.webp": [
    "A",
    "28f12752c001544146823de03e65f978856c9605"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-310.webp": [
    "A",
    "bc6c1f433bdb929c645df5501cf7a238417d6874"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-325.webp": [
    "A",
    "97fbd927d63962dcd53ff41081d34b68f7c05fa7"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-340.webp": [
    "A",
    "fa1c5b9a9a3f1939e70aa7ea9935f407e4e4e7a1"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/night-355.webp": [
    "A",
    "6da75346b65b596712a19c3f67532ea7ca2f4333"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/scene.json": [
    "A",
    "136d02be603d708633105f02f08aec4b46493ec3"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-010.webp": [
    "A",
    "b60e0f8dd1c7cd88fa862574ef4fbefbac4bfefe"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-025.webp": [
    "A",
    "6c443d09c8ee66178fbfae4cc008c0506ff7afce"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-040.webp": [
    "A",
    "1baa0d47e23d8186427b71cafad2a70ec8582cec"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-055.webp": [
    "A",
    "cac0b3f11922033dfe00ae55a4a6dbaa1bbac432"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-070.webp": [
    "A",
    "bf87ff109c34d66e335b4dc178d8116db1236319"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-085.webp": [
    "A",
    "ebfc5baf5e2f307d4b957b0436f98b625aeb9020"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-100.webp": [
    "A",
    "0e7c8bf254b101c6a7ed8e03954dc5bb9a437d4b"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-115.webp": [
    "A",
    "4c56494bd88ecb4aff42e51e4a47a7dbd78c1788"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-130.webp": [
    "A",
    "05a7953075e0e42db5adfb565851203cae89e588"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-145.webp": [
    "A",
    "bdcd2c366c9165998f58fed1998b8d91ce34509c"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-160.webp": [
    "A",
    "7e1e82955420227006f4ec2d31a42a41b9d190a1"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-175.webp": [
    "A",
    "03bd28e08fd9d6882795254fd1d17096e0b683b6"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-190.webp": [
    "A",
    "815283b7f9a4d97a3030e84343ec9e31ca55c47d"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-205.webp": [
    "A",
    "98bf3e537a9f456355c12881da51798eed3743bf"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-220.webp": [
    "A",
    "21ba3705714c98b8db2970c746cb90ba4221f7c6"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-235.webp": [
    "A",
    "b868b2af1ff971175abe5991583699e0f58b329f"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-250.webp": [
    "A",
    "8cd7262e5239415bbeda1aae3e282d8b3749f307"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-265.webp": [
    "A",
    "0170f04492336a020bc99a213c54a885af3119e3"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-280.webp": [
    "A",
    "16d96dc2f1ddd80fc8ea2671d57bf90f58c1c46c"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-295.webp": [
    "A",
    "2ff5536add6282d3c51fab02b51c603ce8269938"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-310.webp": [
    "A",
    "7a9f8b07b4a59cff8da575d12fe69ad705b01a3f"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-325.webp": [
    "A",
    "87aa7efc42a712b417d6d6ceef237525e7330f8a"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-340.webp": [
    "A",
    "9deb14597d92c2158f11cc740d73f65b68b51390"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/view-355.webp": [
    "A",
    "9c7c4bd5acb3103e29811347eb8d0860cd4c6191"
  ],
  "world-map-v3/24v-rc1/assets/locked_horizons/views.json": [
    "A",
    "6f55ce42071a1bc58b65ef5a10e3fbf4e296fd00"
  ],
  "world-map-v3/24v-rc1/assets/world/night-010.webp": [
    "A",
    "3f9870ef3508dc365b50f0331322f182abb102c8"
  ],
  "world-map-v3/24v-rc1/assets/world/scene.json": [
    "A",
    "ab7f5ac873719cead1b0610ba01b5eb464bf55e7"
  ],
  "world-map-v3/24v-rc1/assets/world/view-010.webp": [
    "A",
    "d25d8a769ba70fcb25d7fd014befa654a1d926fc"
  ],
  "world-map-v3/24v-rc1/assets/world/views.json": [
    "A",
    "b355d395fc9b9ffc24fb21369d4569a76bb08bdf"
  ],
  "world-map-v3/24v-rc1/images/abandoned_wallets.webp": [
    "A",
    "7c77c2265d631715361e7454e2ec3b9cec26dc3b"
  ],
  "world-map-v3/24v-rc1/images/alpha_den.webp": [
    "A",
    "8f036d442f425578d5b6657907c022db85fdea97"
  ],
  "world-map-v3/24v-rc1/images/alpha_network_hq.webp": [
    "A",
    "1b2a5737e099451260433ddf978f2d70810c06f7"
  ],
  "world-map-v3/24v-rc1/images/blackglass_reach-reference.webp": [
    "A",
    "07f2add1982cc788d4dffdc794df1f215937a0c1"
  ],
  "world-map-v3/24v-rc1/images/blood_moon_tower.webp": [
    "A",
    "a49459df1744e31682efaee5de50cc47fc752070"
  ],
  "world-map-v3/24v-rc1/images/broken_contracts.webp": [
    "A",
    "24c734c8956b61d54fcd714457c995d38078c0f3"
  ],
  "world-map-v3/24v-rc1/images/burned_archive.webp": [
    "A",
    "72b8a6c8218d97f9ca5a9e044c8b270c6257b82c"
  ],
  "world-map-v3/24v-rc1/images/chain_gate.webp": [
    "A",
    "0d49f6f6d4e55ccf6aff51cfbc88bbb1e4a60f10"
  ],
  "world-map-v3/24v-rc1/images/citadel-reference.webp": [
    "A",
    "b492c64e4971f9429e48860876691d670630d188"
  ],
  "world-map-v3/24v-rc1/images/companions/default_alpha.webp": [
    "A",
    "18c085ab91bd1dcd9255d84a38ac1a14c5c6bd9c"
  ],
  "world-map-v3/24v-rc1/images/companions/defaultpup.webp": [
    "A",
    "757d788fe329d4698b9a8258e7fd9d7741c8a96e"
  ],
  "world-map-v3/24v-rc1/images/companions/husky_alpha.webp": [
    "A",
    "7fe72be54c0881f39d58b2dd823e9a8f601413a1"
  ],
  "world-map-v3/24v-rc1/images/companions/icywolf_alpha.webp": [
    "A",
    "09537606f42731b1b55fef8cafa64d4824efd164"
  ],
  "world-map-v3/24v-rc1/images/companions/rustfang.webp": [
    "A",
    "1064431ddb5e412a920a281aa5e82f760d4142d1"
  ],
  "world-map-v3/24v-rc1/images/dead_relay_exchange.webp": [
    "A",
    "ea8ed3b3b00fb5673f14771192087c61b01f2545"
  ],
  "world-map-v3/24v-rc1/images/edge_of_chain.webp": [
    "A",
    "5aeaac13aa1e3125b059b61ca6c1e91d69d794fc"
  ],
  "world-map-v3/24v-rc1/images/howl_treasury.webp": [
    "A",
    "b205f94a82d97ca5b58e0cad0e196028293fd793"
  ],
  "world-map-v3/24v-rc1/images/iron_march-reference.webp": [
    "A",
    "b7d52c045a8db0b8049e865a93dfe11fa4754c18"
  ],
  "world-map-v3/24v-rc1/images/landmarks.json": [
    "A",
    "ff354ff1865f54205a3227fd4f57b3a4a185ef66"
  ],
  "world-map-v3/24v-rc1/images/locked_horizons-reference.webp": [
    "A",
    "95fb7bd9be150c5cc67c75866df655f5ff3af7f8"
  ],
  "world-map-v3/24v-rc1/images/moon_lab.webp": [
    "A",
    "48a587a50b0e72c4bd3fabe35c71e2e622c4badb"
  ],
  "world-map-v3/24v-rc1/images/oracle_void_doorway.webp": [
    "A",
    "ddd4d17be175766111f8b6fdfe9400bf31c05af5"
  ],
  "world-map-v3/24v-rc1/images/phantom_nodes.webp": [
    "A",
    "5ca1bccc92fb4b2b357af6d7a1018f5ae0faaff1"
  ],
  "world-map-v3/24v-rc1/images/testnet_wastes_dojo.webp": [
    "A",
    "f31c2908e27879cdadee50048760a7f1fe806dc8"
  ],
  "world-map-v3/24v-rc1/images/vault_forge.webp": [
    "A",
    "f9b99d6ac434f48a0abd643707322495ae1ab58d"
  ],
  "world-map-v3/24v-rc1/images/world-map-v2.webp": [
    "A",
    "a4e3e4130af299f5d6fef72b61e97accd38444b7"
  ],
  "world-map-v3/24v-rc1/images/world-v2-geometry.json": [
    "A",
    "7a781c26eea9b0646a64710172c2868ca018a550"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "A",
    "77a623aa39cde71e0b1c8f33092f07ecd2e30806"
  ],
  "world-map-v3/24v-rc1/js/activities.js": [
    "A",
    "39493bf7ee88978d20072c918b00a41f1747235c"
  ],
  "world-map-v3/24v-rc1/js/actor-visual.js": [
    "A",
    "acb8d79acb7dc658e1d08bf619ed5c75d8edf916"
  ],
  "world-map-v3/24v-rc1/js/atlas.js": [
    "A",
    "496c21575c02ef215185cae1f5ee6837b74da994"
  ],
  "world-map-v3/24v-rc1/js/frontier-intel.js": [
    "A",
    "bab1ca0f60915e97b4a3666a0a5dc77b61e6158e"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "A",
    "f314e4951274557c4640cbba7632a76a47427461"
  ],
  "world-map-v3/24v-rc1/js/game-session.js": [
    "A",
    "62318e7496d3e4effc78a5c66f6cb8e024d9e516"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "A",
    "23c23ff4a96cea8a565017b7af9b2ba41198b951"
  ],
  "world-map-v3/24v-rc1/js/progression.js": [
    "A",
    "892e35900a7ddc9a2b4c6f553d90c6113671f6fc"
  ],
  "world-map-v3/24v-rc1/js/resource.js": [
    "A",
    "011788ab79c1a5bd22c04c38f453246b11bca45b"
  ],
  "world-map-v3/24v-rc1/style.css": [
    "A",
    "80d3e962014e8cb5d2b238160860972c2eff065b"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyWorldMapVThreeNative}=await import('./${HELPER.slice(6)}');
 verifyWorldMapVThreeNative(expected);process.exit(0);
}
`;}
export function verifyWorldMapVThreeNative(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",expectedHelper]};
 const expected=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,[,hash]] of Object.entries(files)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"world_map_v_three_native-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS world_map_v_three_native scope and unchanged release history");
}
