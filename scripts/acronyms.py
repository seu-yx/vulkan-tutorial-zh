"""Technical abbreviations shared by translation, proofreading and the site audit."""
from collections import Counter
import re

from bs4 import NavigableString


# Use a vocabulary rather than treating every capitalized heading as an identifier.
ACRONYMS = frozenset("""
    BLAS TLAS BVH AABB OMM GPU CPU NPU APU ALU SIMD SIMT FPU VRAM RAM DRAM DMA
    API ABI SDK NDK IDE CLI GUI FPS HDR RGB RGBA MSAA SSBO UBO BDA VRS LOD PBR
    BRDF IBL HLSL GLSL GLFW GLM CUDA SPIR-V NNEF ONNX MLIR IREE RAII VUID
    NCHW NHWC HRTF CCD FABRIK GEMM KTX KTX2 ASTC JPEG PNG JSON
""".split())
_START = r"(?<![A-Za-z0-9_])(?<!::)(?<![A-Za-z0-9_]\.)"
_END = r"(?:es|s)?(?![A-Za-z0-9_]|::|\.[A-Za-z0-9_])"
ACRONYM_RE = re.compile(_START + "(" + "|".join(map(re.escape, sorted(ACRONYMS))) + ")" + _END)
# For automatic correction, also exclude slash-separated names and compound identifiers.
_WORD = re.compile(_START + r"(?<![/\\-])([A-Z]{3,})" + _END + r"(?![/\\-])")
_URL = re.compile(r"(?:https?://|www\.)[^\s<>]+", re.I)


def prose_acronyms(block):
    """Only consider standalone abbreviations in prose, never code or link targets."""
    for node in block.descendants:
        if type(node) is not NavigableString or not re.search(r"[A-Z]{3}", node):
            continue
        if any(parent.name in {"pre", "code", "kbd", "samp", "math", "svg", "a"}
               or "vt-term" in parent.get("class", []) for parent in node.parents):
            continue
        yield from _WORD.findall(_URL.sub(" ", node))


def acronym_mismatches(english, chinese):
    """Require a unique missing source abbreviation and one unexpected one-letter typo."""
    source = Counter(prose_acronyms(english))
    if not source:
        return []
    translation = Counter(prose_acronyms(chinese))
    missing = list((source - translation).elements())
    extra = list((translation - source).elements())
    if len(missing) != 1 or len(extra) != 1:
        return []
    expected, actual = missing[0], extra[0]
    if (expected not in ACRONYMS or actual in ACRONYMS or actual in source
            or len(actual) != len(expected)
            or sum(a != b for a, b in zip(actual, expected)) != 1):
        return []
    return [{"actual": actual, "expected": expected}]
