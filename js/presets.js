(function (root, factory) {
  const Tokens = typeof module !== 'undefined' && module.exports
    ? require('./tokens.js')
    : root && root.FX50 && root.FX50.Tokens;
  const api = factory(Tokens);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.Presets = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Tokens) {
  'use strict';

  function preset(id, title, mode, angleUnit, code, inputGuide, sampleTests = []) {
    const normalizedCode = String(code).replace(/[\r\n]/g, '');
    return {
      id,
      title,
      mode,
      angleUnit,
      bytes: Tokens.countBytes(normalizedCode),
      code: normalizedCode,
      inputGuide,
      sampleTests
    };
  }

  const SCHOOL_PRESETS = [
    preset(
      "P1", "Simultaneous Equations, Quadratic & Completing the Square", "CMPLX", 'Deg',
      "?→A:?→B:?→C:π→D:?→D:D=π⇒Goto1:?→X:π→Y:?→Y:Y=π⇒Goto0:A+Bπ+Cπ²+De+Xe²+Ye³:Ans≠Conjg(Ans⇒Goto2:AX−DB→M:(BY−XC)÷M◢(CD−YA)÷M:Goto3:Lbl2:?→M:AD+BX→C:M=0⇒AX−BD→C:i(C+Conjg(C))÷(Conjg(C)−C:Goto3:Lbl0:X→Y:A◢B÷2÷A◢−Ans→X:.5(X+Conjg(X→B:C+A(X−B)²→M◢D−2AB(X−B)÷i◢Y−AB²+iAns→Y:Goto3:Lbl1:A◢B÷2÷A◢−Ans→X:C−AX²→Y:X−√(−Y÷A→B:2X−B→A:Y:Lbl3",
      "For a linear system ax+by+c=0 and dx+ey+f=0, enter a,b,c,d,e,f in that order.",
      [{"name": "Solve 2x+y??=0 and x???=0", "inputs": ["2", "1", "-7", "1", "-1", "-2"], "expectedOutputs": ["3"], "expectedFinalAns": "1"}]
    ),
    preset(
      "P2", "Identities", "CMPLX", 'Deg',
      "1+i→X:ᴇ3→A:A²→B:Fix 0:?→M:?→Y:YM−:Rnd(M÷B→C:BCM−:Rnd(M÷A→D:ADM−:Norm 1:C=0⇒iD→C:CConjg(D:Ans−Conjg(Ans→Y:CConjg(M÷Y:Ans+Conjg(Ans◢MConjg(D÷Y:Ans+Conjg(Ans",
      "Enter the left-hand side as an expression in X, then the right-hand side with unknown coefficients A and B.",
      []
    ),
    preset(
      "P3", "Scale of Map", "COMP", 'Deg',
      "?→A:?→B:?→C:?→D:C=0⇒ᴇ6D→C:B=0⇒ᴇ4C÷A²→B◢A=0⇒√(ᴇ4C÷B→A◢A²B÷ᴇ4◢Ans÷ᴇ6",
      "Enter map scale A, map area B (cm簡), actual area C (m簡) and D (km簡). Enter 0 for the unknown value.",
      [{"name": "Scale 1:20000 and map area 4 cm簡", "inputs": ["20000", "4", "0", "0"], "expectedOutputs": ["160000"], "expectedFinalAns": "0.16"}]
    ),
    preset(
      "P4", "Linear Programming", "SD", 'Deg',
      "ClrStat:For 1→X To 5:A→M:B→A:C→B:D→C:.1→D:?→D:D=.1⇒Break:?→Y:ᴇ4D+Y→D:?→Y:D−Y%%→D:Next:Fix 0:ᴇ4M→M:While M≥Rnd(M:Rnd(B%%→Y:YRnd(A)−Rnd(A%%)Rnd(B→X:If X:Then X⁻¹(AY−BRnd(A%%→Y:X⁻¹(BRnd(A)−ARnd(B→X:C+ᴇ−7≥Rnd(C%%)X+YRnd(C⇒D+ᴇ−7≥Rnd(D%%)X+YRnd(D⇒ᴇ4(Rnd(M÷ᴇ8)X+Rnd(M%%)Y)−Rnd(MDT:IfEnd:B→X:C→B:X→C:M+9%→M:If 50M=Rnd(50M:Then A→X:C→A:D→C:X→D:IfEnd:WhileEnd:Norm 1:minX◢maxX",
      "Enter the five coefficient triples from the worksheet in order (four constraint slots and the objective slot); the program performs a randomized search and displays minX then maxX.",
      []
    ),
    preset(
      "P5", "Polynomial Division Deg 3+4", "COMP", 'Deg',
      "π→X:?→Y:?→M:?→A:?→B:?→C:?→D:?→X:A┘Y◢(B−AnsM)┘Y◢(C−AnsM)┘Y◢D−AnsM→D:X=π⇒Goto1:D┘Y◢X−AnsM→D:Lbl1:D",
      "Enter divisor coefficients Y and M, then dividend coefficients A, B, C, D, X in descending powers. For a cubic, submit a blank at X? to keep the preset ? sentinel.",
      [{"name": "Divide 2x糧+3x簡??1x?? by x?? (cubic mode)", "inputs": ["1", "-2", "2", "3", "-11", "-6", ""], "expectedOutputs": ["2", "7", "3"], "expectedFinalAns": "0"}]
    ),
    preset(
      "P6", "Solving Simple Trigonometric Equations", "COMP", 'Deg',
      "?→M:?→A:?→B:π→C:?→C:π→D:−B÷A→Y:Y→X:C=π⇒Goto3:?→D:D=π⇒Goto2:π→Y:?→Y:C≠0→D:Y=π⇒Goto2:C→B:Y→C:2→D:Lbl2:B²−4AC→Y:Y<0⇒Goto4:(√(Y)−B)÷2A→X:−B÷A−X→Y:Lbl3:Y→A:D≠2⇒Goto6:Y<0⇒Goto5:√(Y→A:Lbl6:A→B:M≠2⇒B²>1⇒Goto5:tan⁻¹(B→C:M=0⇒sin⁻¹(B→C:M=1⇒cos⁻¹(B→C:πʳ+C−2(M<2)(C−90M→B:C≥0⇒C◢B≠C⇒B◢C≤0⇒360+C−B⇒Ans+B◢D≠2⇒Goto5:−A→A:A<0⇒Goto6:Lbl5:X=Y⇒Goto4:X→Y:Goto3:Lbl4:While D=1:0→D:0→Y:0→X:Goto3:WhileEnd:−1",
      "Enter function selector M (sin=0, cos=1, tan=2), degree A, then equation coefficients in descending powers. The worksheets list multiple prompts with defaults; use the corresponding worked-example input sequence.",
      []
    ),
    preset(
      "P7", "Change of Subject", "CMPLX", 'Deg',
      "π→B:e→C:√3→D:?→M:?→A:While1:?→X:ᴇ−7>Abs(sin(arg(MAConjg(i−X◢WhileEnd",
      "Enter equation residual, denominator LCM, one answer option and whether it is correct. The While 1 loop prompts for further options; use ProgramRunner with a finite step limit.",
      []
    ),
    preset(
      "P8", "Circle-Line Intersection", "CMPLX", 'Deg',
      "?→X:?→Y:?→D:−X÷2→X◢−Y÷2→Y◢X²+Y²−D→C:√(Abs(C◢?→A:?→B:?→M:AX+BYM+:M²−C(A²+B²→C:Abs(X)²+Abs(Y)²−.5(D+Conjg(D:Abs(M)²−Ans(Abs(A)²+Abs(B²→D:If C=D:Then (A²+B²)⁻¹→D:D√(−C→C:X−MDA+BC◢Y−MDB−AC◢X−MDA−BC◢Y−MDB+AC:Else ?→Y:While2D=C+Conjg(C:Di÷(D−C:Goto0:WhileEnd:.5arg(C→A:−.5cos⁻¹(−D÷Abs(C→M:Y⇒2MM−:i(Y>2→B:B+tan(A+M◢B+tan(A−M:Lbl0",
      "Enter circle coefficients D,E,F for x簡+y簡+Dx+Ey+F=0, then line coefficients A,B,C for Ax+By+C=0.",
      [{"name": "Intersect x簡+y簡??x+6y??2=0 with x+2y??=0", "inputs": ["-4", "6", "-12", "1", "2", "-6"], "expectedOutputs": ["2", "-3", "5", "6", "0", "2"], "expectedFinalAns": "2"}]
    ),
    preset(
      "P9", "Sequences", "COMP", 'Deg',
      "?→A:?→B:?→C:?→D:?→M:D+(M−C)(B+.5A(C+M−1◢Pol(1,0:While M>C+1:AX+BY→X:(X−BY)÷A→Y:1M−:WhileEnd:?→M:(M−BYD)÷X→M:?→X:For C→C To X−1:AM+BD→Y:M→D:Y→M:Next:For X→X To C−1:(M−AD)÷B→Y:D→M:Y→D:Next:D",
      "Enter the sequence mode parameters A, B, C, D, M; answer each later input prompt when the program requests a term. This program has an interactive input loop.",
      []
    ),
    preset(
      "P10", "Logarithmic Transformation", "CMPLX", 'Deg',
      "?→A: ?→B: ?→C: ?→D: ?→M: e→Y: e→X:?→Y: Y≠e⇒(Y−D)⌟(M−C→M: While B≠Conjg(B:?→X: Abs(B)ˣ√(D−CM+MX^(-iA→Y◢0=sin(90°Bi⇒-Y→Y◢ WhileEnd:B^(D−CM→C◢ If A=Conjg(A: Then M log(A,B→B◢While 1: ?→X: CX^(B→Y◢ WhileEnd: ElseB^(M→B◢ While 1: ?→X: CB^(X→Y◢ WhileEnd",
      "Enter the bases and two points following the worksheet prompts. The final While 1 sections are interactive; drive them with ProgramRunner and a finite step limit, not a single-input batch.",
      []
    ),
    preset(
      "P11", "Rotation, Reflection, Equation of Straight Line", "COMP", 'Deg',
      "ClrMemory:?→A:?→B:7!→X:−X→Y:?→C:?→D:If 90>Abs(C:Then Pol(C−A,D−B:tan(Y◢B−AAns◢X◢−tan(Y)⁻¹→X:.5(B+D−X(A+C→Y:Else D=0⇒−C→C:C=X⇒2D−A→A:C=Y⇒2D−B→B:Rec(Pol(A,B),Y+C◢Y",
      "For x-axis reflection, enter point coordinates 3,5, then choose X and submit a blank at the final prompt as shown in the worksheet.",
      [{"name": "Reflect (3,5) in the x-axis", "inputs": ["3", "5", "X", ""], "expectedOutputs": ["3"], "expectedFinalAns": "-5"}]
    ),
    preset(
      "P12", "Simplify Polynomials", "CMPLX", 'Deg',
      "50i→X:8ᴇ−5i→Y:?→A:Fix0:.5(A+Conjg(A→D:(A−D)÷X→B:50²→M:Rnd(D÷M→X:D−MX→A:Rnd(B÷M→C:B−MC→B:X+Ci→Y:MM−:Lbl1:1M+:MA÷(M<556→X:Rnd(X→D:9ᴇ−4<Abs(X−D⇒ Goto1:Rnd(MB→C:625ᴇ3(MB−C→X:9ᴇ−4<(Abs(X)>562.5)+Abs(X−Rnd(X⇒Goto1:Rnd(X→B:C+B⇒−D÷Ans→X:Norm1:D┘M◢C┘M◢B⇒B┘M◢Fix0:.5(Y+Conjg(Y→A:(Y−A)i→C:Rnd(A÷50²→D:Norm1:50²D−A→A◢C◢D",
      "Enter the expression in A. The program uses a randomized approximation loop; results depend on its iterative search.",
      []
    ),
    preset(
      "Z-1", "Polynomial Division Lite", "COMP", 'Deg',
      "?→A:?→B:?→C:?→D:?→X:?→Y:?→M:A┘Y◢(B−AnsM)┘Y◢(C−AnsM)┘Y◢(D−AnsM)┘Y◢X−AnsM",
      "Enter the five dividend coefficients A,B,C,D,X in descending powers, then divisor coefficients Y,M for Yx+M.",
      [{"name": "Divide 2x??2x糧??5x簡??04x??05 by x+3", "inputs": ["2", "2", "-35", "-104", "-105", "1", "3"], "expectedOutputs": ["2", "-4", "-23", "-35"], "expectedFinalAns": "0"}]
    ),
    preset(
      "Z-2", "Percentage", "CMPLX", 'Deg',
      "0→C:?→C:C=0⇒i→C:?→M:?→Y:?→X:?→D:.5i(Conjg(X)−X→A:A⇒A÷(X−Ai→C:A⇒A→X:For1→ATo3:Abs(M)≤2(M=Conjg(M⇒Mi→M:M→B:Y→M:X→Y:B→X:Next:1+D→D:MD(D≠1→A:Y=0⇒A→Y:Abs(X⇒Y→A:Abs(X⇒X+i→Y:(Y−A)(A≠0)(C=i→B:Abs(B⇒i−2iB÷(B−Conjg(B→C:.5(1+Ci→A:A(M−Conjg(MM-:Y−A(Y−Conjg(Y→Y:(C≠i→B:M=0⇒Y÷DM+:D=1⇒Y÷M→D:BC◢M◢Y◢(Y−C)(C⁻¹+i◢1−D+Bi(M−Y",
      "Enter cost, marked price, selling price, profit and discount in that order. Type 0 for an unknown amount or rate.",
      []
    ),
    preset(
      "Z-3", "Polynomial Division Full", "COMP", 'Deg',
      "ClrMemory:?→M:?→A:?→B:M≥2⇒?→C:M→Y:M=3⇒?→Y: ?→D:D⌟A→D:?→X:(X−BD)⌟A→X:M=3⇒0→A:?→M:BX+CDM-:A=0⇒Goto3:M⌟A→M:Y=1⇒Goto1:?→A:A−BM−CX→A:?→B:B−CM→B:Goto0: Lbl3:?→A:A−CX−YD→A:?→B:B−YX→B:Goto0:Lbl1:?→C:(C−BM)⌟A→A:?→C:C−BA→B: Lbl0:D◢X◢M◢A◢B",
      "Enter divisor degree first, then its coefficients, followed by dividend coefficients in descending powers. Results are remainder coefficients followed by quotient coefficients.",
      [{"name": "Divide 2x??5x糧??x簡+3x?? by x簡??x+1", "inputs": ["2", "1", "-2", "1", "2", "5", "-2", "3", "-7"], "expectedOutputs": ["2", "9", "14", "22"], "expectedFinalAns": "-21"}]
    ),
  ];

  return { SCHOOL_PRESETS };
});
