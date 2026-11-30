import assert from "node:assert/strict";
import test from "node:test";
import { learningExams } from "./learning-exams";
import { ROLE_CERTIFICATIONS, mergeRoleCertification, recommendCertifications, requirementProgress, roleExamOpen, roleForLegacyExam } from "./role-certifications";

test("every older test exam belongs to exactly one role certificate", () => {
  for (const exam of learningExams) {
    const owners = ROLE_CERTIFICATIONS.filter(cert => cert.legacyExams.includes(exam.slug));
    assert.equal(owners.length, 1, exam.slug);
    assert.equal(roleForLegacyExam(exam.slug)?.slug, owners[0].slug);
  }
});

test("a role certificate asks for the modules and labs of the exams it replaces", () => {
  for (const cert of ROLE_CERTIFICATIONS) {
    for (const slug of cert.legacyExams) {
      const exam = learningExams.find(item => item.slug === slug)!;
      for (const module of exam.requiredModules) assert.ok(cert.requiredModules.includes(module), `${cert.slug} ${module}`);
      for (const lab of exam.requiredLabs) assert.ok(cert.requiredLabs.includes(lab), `${cert.slug} ${lab}`);
    }
  }
});

test("requirement progress counts modules and labs separately", () => {
  const cert = ROLE_CERTIFICATIONS.find(item => item.slug === "tcpt")!;
  const progress = requirementProgress(cert, new Set(["web-security-owasp"]), new Set());
  assert.deepEqual({ modules: progress.modules, modulesTotal: progress.modulesTotal, labs: progress.labs, labsTotal: progress.labsTotal, ready: progress.ready }, { modules: 1, modulesTotal: 2, labs: 0, labsTotal: 2, ready: false });
  assert.equal(requirementProgress(cert, new Set(cert.requiredModules), new Set(cert.requiredLabs)).ready, true);
});

test("recommendations leave out earned certificates and put the closest first", () => {
  const list = recommendCertifications(new Set(["tcna"]), new Set(["cctv-system-design"]), new Set(["cctv-capacity-and-privacy-plan"]));
  assert.ok(!list.some(item => item.cert.slug === "tcna"));
  assert.equal(list[0].cert.slug, "tcsd");
});

test("with no progress the learner's skill decides the order", () => {
  const list = recommendCertifications(new Set(), new Set(), new Set(), { tcsa: 60, tcpt: 10 });
  assert.equal(list[0].cert.slug, "tcsa");
});

test("a stored edit overrides fields, a broken one is ignored, and the coded parts stay", () => {
  const base = ROLE_CERTIFICATIONS[0];
  const edited = mergeRoleCertification(base, { acronym: "tcnx", priceTec: 400 }, "OPEN");
  assert.equal(edited.acronym, "TCNX");
  assert.equal(edited.priceTec, 400);
  assert.equal(edited.status, "OPEN");
  assert.deepEqual(edited.legacyExams, base.legacyExams);
  const broken = mergeRoleCertification(base, { acronym: 42, exam: "x" }, "WHATEVER");
  assert.equal(broken.acronym, base.acronym);
  assert.equal(broken.status, "DRAFT");
});

test("an exam opens only when the certificate is open and priced", () => {
  const base = ROLE_CERTIFICATIONS[0];
  assert.equal(roleExamOpen(base), false);
  assert.equal(roleExamOpen({ ...base, status: "OPEN" }), false);
  assert.equal(roleExamOpen({ ...base, status: "OPEN", priceTec: 0 }), true);
  assert.equal(roleExamOpen({ ...base, status: "DRAFT", priceTec: 300 }), false);
});
