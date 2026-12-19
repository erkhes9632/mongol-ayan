// WebGL2 байгаа эсэхийг шалгана (three.js r163+ зөвхөн WebGL2 дэмждэг).
// ?2d гэж хаягт нэмбэл 2D хувилбарыг хүчээр нээнэ (шалгахад хэрэгтэй).
export function webglSupport() {
  if (new URLSearchParams(location.search).has('2d')) return { ok: false, reason: 'forced' };
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return { ok: false, reason: window.WebGLRenderingContext ? 'blocked' : 'unsupported' };
    // Программ хангамжаар зурдаг (GPU-гүй) бол удаан ажиллана
    const fast = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    // Зарим хөтөч (шинэ headless Chrome) SwiftShader-ийг «хурдан» гэж мэдээлдэг тул нэрээр нь ч шалгана
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    fast?.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true, slow: !fast || software };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export const REASON_TEXT = {
  unsupported: 'Таны хөтөч 3D график (WebGL2) дэмжихгүй байна.',
  blocked: 'Таны хөтөч эсвэл төхөөрөмж дээр 3D график (WebGL) унтарсан эсвэл хаагдсан байна.',
  error: '3D график эхлүүлэх үед алдаа гарлаа.',
  load: '3D хэсгийг ачаалж чадсангүй. Интернэт холболтоо шалгаад хуудсаа дахин ачаална уу.',
  forced: '2D хувилбар нээгдлээ.',
  software: 'Таны төхөөрөмж 3D-г GPU-гүйгээр (программаар) зурах тул маш удаан ажиллана. Иймээс 2D хувилбарыг нээлээ.',
};
