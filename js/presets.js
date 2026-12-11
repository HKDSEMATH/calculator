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

  // Legacy V1 school presets (kept for the calculatorLW snapshot and regression tests).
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
      "Enter the Objective function (p, q, r for px+qy+r) FIRST, then up to 4 constraints (a, b, c for ax+by+c ≤ 0). With only 3 constraints, press EXE at the 5th D? prompt (or append 0.1 in Quick Batch Test).",
      [{"name": "HKDSE 17-P2-Q37: 8x-6y+11 on x-11<=0, -4x-5y+19<=0, 7x-6y+11<=0", "inputs": ["8", "-6", "11", "1", "0", "-11", "-4", "-5", "19", "7", "-6", "11", "0.1"], "expectedOutputs": ["1"], "expectedFinalAns": "11"}]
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

  const PROGRAM_LIBRARY = [
    preset("P1", "Simultaneous Equations, Quadratic & Completing the Square", "CMPLX", 'Deg',
      "?→A:?→B:?→C:π→D:?→D:D=π⇒Goto1:?→X:?→Y:A+Bπ+Cπ²+De+Xe²+Ye³→M:Abs(M−Conjg(M))>0⇒Goto2:AX−DB→M:(XC−BY)÷M◢(YA−CD)÷M◢Goto3:Lbl2:?→M:AD+BX→C:M=0⇒AX−BD→C:i(C+Conjg(C))÷(Conjg(C)−C)◢Goto3:Lbl1:−B÷2÷A→X:C−AX²→Y:X−√(−Y÷A→B◢2X−B→A:Lbl3",
      "Quadratic: enter a, b, c. Linear system ax+by=c and dx+ey=f: enter a, b, c, d, e, f. Unknown k: enter i for k.",
      []
    ),
    preset("P2", "Polynomial Division Lite", "COMP", 'Deg',
      "?→A:?→B:?→C:?→D:?→X:?→Y:?→M:M┘Y→M:A┘Y◢B┘ Y–AnsM◢C┘Y–AnsM◢D┘Y–AnsM◢X–AnsYM",
      "Enter the five dividend coefficients in descending powers, then the divisor coefficients Y and M for Yx+M.",
      []
    ),
    preset("P2.1", "Polynomial Division Full", "COMP", 'Deg',
      "ClrMemory:?→M:?→A:?→B:M≥2⇒?→C:M→Y:M=3⇒?→Y: ?→D:D⌟A→D:?→X:(X−BD)⌟A→X:M=3⇒0→A:?→M:BX+CDM-:A=0⇒Goto 3:M⌟A→M:Y=1⇒Goto 1:?→A:A−BM−CX→A:?→B:B−CM→B:Goto 0: Lbl 3:?→A:A−CX−YD→A:?→B:B−YX→B:Goto 0:Lbl 1:?→C:(C−BM)⌟A→A:?→C:C−BA→B: Lbl 0:D◢X◢M◢A◢B",
      "Enter the divisor degree first, then its coefficients, followed by the dividend coefficients in descending powers.",
      []
    ),
    preset("P3", "Identities", "CMPLX", 'Deg',
      "1+i→X:ᴇ3→A:ᴇ6→B:Fix0:?→M:?→Y:Rnd((M−Y)÷A→D:M−Y−AD→M:Rnd(D÷A→C:D−AC→D:Norm1:Conjg(D)C−DConjg(C→Y:Y⁻¹(MConjg(C)−CConjg(M◢Y⁻¹(Conjg(M)D−MConjg(D",
      "Enter the left-hand side as an expression in X, then the right-hand side with unknown coefficients A and B.",
      []
    ),
    preset("P4", "Solving Simple Trigonometric Equations", "CMPLX", 'Deg',
      "?→M:?→D:D−2→D:?→A:D=2⇒?→X:?→B:D=2⇒?→X:D<0⇒Goto 1:?→C:D=1⇒?→X:D+C²=1⇒0→D:B²−4AC→Y:Y<0⇒Goto 4:(−B+√(Y))÷2÷A→X:(−B−√(Y))÷2÷A→Y:Goto 3:Lbl 2:0→X:0→D:Goto 5:Lbl 1:−B÷A→Y:Y→X:Lbl 3:D³Y<DY⇒Goto 5:Y→A:D>1⇒√Y→A:Lbl 6:(2−M)A²>2−M⇒Goto 7:tan⁻¹ A→B:M=0⇒sin⁻¹ A→B:M=1⇒cos⁻¹ A→B:180M+(M²−M−1)(B−180)→C:B≥0⇒B◢C≠B⇒C◢B>0⇒Goto 7:360+B≠C⇒360+B◢Lbl 7:−A→A:D³A<DA⇒Goto 6:Lbl 5:X=Y⇒Goto 4:X→Y:Goto 3:Lbl 4:D=1⇒Goto 2:−1",
      "Enter the function selector, degree and equation coefficients following the worksheet prompts.",
      []
    ),
    preset("P5", "Circle and Line Intersection", "CMPLX", 'Deg',
      "?→X:?→Y:?→D:−X÷2→X◢−Y÷2→Y◢X²+Y²−D→M:√(Abs(M◢?→A:?→B:?→C:C−AX−BY→C:C²−M(A²+B²→M:Abs(X)²+Abs(Y)²−.5(D+Conjg(D→D:Abs(C)²−(Abs(A)²+Abs(B)²)D→D:M≠D⇒Goto 1:A²+B²→D:√(−M)÷D→M:CA÷D+X→X:CB÷D+Y→Y:X+BM◢Y−AM◢X−BM◢Y+AM◢Goto 2:Lbl 1:?→Y:If 2D=M+Conjg(M:Then Di÷(D−M:Else .5arg(M→A:.5cos⁻¹(−D÷Abs(M→M:Y=0⇒−M→M:0→B:Y=12⇒i→B:tan(A+M)+B◢tan(A−M)+B:IfEnd:Lbl 2",
      "Enter circle coefficients D, E, F for x²+y²+Dx+Ey+F=0, then line A, B, C for Ax+By=C (e.g. x+2y=6 → 1, 2, 6).",
      []
    ),
    preset("P6", "Logarithmic Transformation", "CMPLX", 'Deg',
      "?→A: ?→B: ?→C: ?→D: ?→M: e→Y: e→X:?→Y: Y≠e⇒(Y−D)⌟(M−C→M: While B≠Conjg(B:?→X: Abs(B)ˣ√(D−CM+MX^(-iA→Y◢0=sin(90°Bi⇒-Y→Y◢ WhileEnd:B^(D−CM→C◢ If A=Conjg(A: Then M log(A,B→B◢While 1: ?→X: CX^(B→Y◢ WhileEnd: ElseB^(M→B◢ While 1: ?→X: CB^(X→Y◢ WhileEnd",
      "Enter the bases and two points following the worksheet prompts; the final while loops are interactive.",
      []
    ),
    preset("P7", "Scale of Map", "COMP", 'Deg',
      "?→A:?→B:?→C:?→D:C=0⇒1ᴇ6D→C:B=0⇒1ᴇ4C÷A²→B◢A=0⇒√(1ᴇ4C÷B)→A◢A²B÷1ᴇ4◢Ans÷1ᴇ6◢",
      "Enter map scale A, map area B (cm²), actual area C (m²) and D (km²). Enter 0 for the unknown value.",
      []
    ),
    preset("P8", "Sequences", "COMP", 'Deg',
      "?→M:?→A:?→B:?→C:?→D:If M=1:Then ?→M:1→X:0→Y:While M>C+1:AX+BY→X:(X−BY)÷A→Y:M−1→M:WhileEnd:?→M:(M−BYD)÷X→M:?→X:While C<X:AM+BD→Y:M→D:Y→M:C+1→C:WhileEnd:While C>X:(M−AD)÷B→Y:D→M:Y→D:C−1→C:WhileEnd:D:Else?→X:D+(X−C)(A(C+X−1)÷2+B:IfEnd",
      "Enter the sequence mode M and parameters A, B, C, D; answer each later prompt when the program requests a term.",
      []
    ),
    preset("P9", "Linear Programming", "SD", 'Deg',
      "ClrStat:For 1→X To 5:B→A:C→B:D→C:M→D:?→M:?→Y:ᴇ4M+Y→M:?→Y:M+Y÷ᴇ4→M:Next:Fix 0:ᴇ4M+ᴇ(–)3→M:Lbl 1:Rnd(A÷ᴇ4)B–ARnd(B÷ᴇ4→Y:Rnd(A÷ᴇ4)Rnd(B)–Rnd(B÷ᴇ4)Rnd(A→X:X=0⇒Goto 2:Y÷X→Y:(Rnd(B)A–Rnd(A)B)÷X→X:Rnd(C÷ᴇ4)X+Rnd(C)Y>C+1ᴇ(–)7⇒Goto 2:Rnd(D÷ᴇ4)X+Rnd(D)Y>D+ᴇ(–)7⇒Goto 2:ᴇ4(Rnd(M÷ᴇ8)X+Rnd(M÷ᴇ4)(Y–2))+Rnd(M)DT:Lbl 2:B→X:C→B:X→C:3Rnd(M)–2M→M:M<Rnd(M)⇒Goto 1:A→X:C→A:D→C:X→D:M–Rnd(M)<.04⇒Goto 1:Norm 1:minX◢maxX",
      "Enter the five coefficient triples from the worksheet in order (four constraints and the objective).",
      []
    ),
    preset("P10", "Simplify Polynomials", "CMPLX", 'Deg',
      "i√(2ᴇ3→X:X÷5ᴇ5→Y:?→A:0→M:Fix0:Lbl1:M+1→M:M(A+Conjg(A))÷2÷(M<500→D:M(A−Conjg(A))÷2÷Y→B:Rnd(B÷5ᴇ5→C:B−5ᴇ5C→X:Rnd(X→B:Abs(D−Rnd(D))+Abs(X−B)+Rnd(B÷999)²>ᴇ−3⇒Goto1:Rnd(D÷2ᴇ3→A:Rnd(D−2ᴇ3A→D:Rnd(C÷2ᴇ3→Y:C−2ᴇ3Y→C:C+B≠0⇒−D÷(C+B→X:Norm1:D┘M◢C┘M ◢B≠0⇒B┘M◢Fix0:Rnd(A÷2ᴇ3→D:2ᴇ3D−A→A:Norm1:A┘M◢−Y┘M◢D┘M",
      "Enter the expression in A. The program uses a randomized approximation loop.",
      []
    ),
    preset("P11", "Rotation, Reflection, Equation of Straight Line", "COMP", 'Deg',
      "?→A:?→B:7920→X:-X→Y:?→C:0→D:?→D:C²<8100⇒Goto1:D=0⇒-C→C:C=X⇒2D-A→A:C=Y⇒2D-B→B:Acos(C)-Bsin(C◢Bcos(C)+Asin(C◢Goto0:Lbl1:(D-B)÷(C-A◢B-AAns:Lbl0",
      "For x-axis reflection, enter point coordinates 3, 5, then choose X and submit a blank at the final prompt.",
      []
    ),
    preset("P12", "Change of Subject", "CMPLX", 'Deg',
      "π→B:e→C:√(3→D:?→M:?→A:While1:?→X:ᴇ−7>Abs(sin(arg(MA÷(i−X))))◢WhileEnd",
      "Enter the equation residual, denominator LCM, one answer option and whether it is correct.",
      []
    ),
    preset("P13", "Percentage", "CMPLX", 'Deg',
      "0→C:?→C:C=0⇒i→C:?→M:?→Y:?→X:?→D:Conjg(X→A:X≠A⇒.5i(A−X→X:X≠A⇒X÷(A+Xi→C:For1→ATo3:Abs(M)≤2(M=Conjg(M⇒Mi→M:M→B:Y→M:X→Y:B→X:Next:1+D→D:MD(D≠1→A:Y=0⇒A→Y:IfX≠0:ThenY→A:X+i→Y:IfEnd:(Y−A)(A≠0→B:C=i⇒i−2iB÷(B−Conjg(B−(B=0→C:.5(1+Ci→A:M−A(M−Conjg(M→M:Y−A(Y−Conjg(Y→Y:(C≠i→B:M=0⇒Y÷D→M:D=1⇒Y÷M→D:BC◢M◢Y◢B(Y−C)(C⁻¹+i◢1−D+Bi(M−Y",
      "Enter cost, marked price, selling price, profit and discount in that order. Type 0 for an unknown.",
      []
    ),
    preset("P14", "Completing the Square", "CMPLX", 'Deg',
      "?→A:?→B:?→C:?→D:?→M:A◢B÷(2A)→X◢(X+Conjg(X))÷2→Y:C+A(X-Y)²◢D-2AY(X-Y)÷i◢M-AY²",
      "Enter the coefficients A, B, C, D and M for the completing-the-square expression.",
      []
    )
  ];

  return { SCHOOL_PRESETS, PROGRAM_LIBRARY };
});
