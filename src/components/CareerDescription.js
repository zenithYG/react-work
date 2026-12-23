import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { COMPANY } from '../constants/company';
import { careerDuration, formatCareerPeriod, projectPeriods, textItems } from '../utils/careerDescription';
import { documentFileName } from '../utils/companyTheme';
import { resumeEmail } from '../utils/resumeContact';
import DocumentPreview from './DocumentPreview';

function DetailList({ label, items }) {
  const values = textItems(items);
  if (!values.length) return null;
  return <div className="career-detail">
    <h4 data-pdf-block data-pdf-keep-next>{label}</h4>
    <ul>{values.map((value, index) => <li data-pdf-block key={index}>{value}</li>)}</ul>
  </div>;
}

export function CareerDocument({ resume, documentRef, exportLayout = false }) {
  const companies = Array.isArray(resume.workingExperience) ? resume.workingExperience : [];
  const projectsCount = companies.reduce((sum, company) => sum + (company.projects?.length || 0), 0);
  const research = Array.isArray(resume.researchProject) ? resume.researchProject : [];
  return <article ref={documentRef} className="career-document" data-pdf-export={exportLayout ? 'true' : undefined} aria-label="경력기술서 원문">
    <header className="career-document-header" data-pdf-block>
      <p className="career-eyebrow">CAREER DESCRIPTION</p>
      <h1>경력기술서</h1>
      <div className="career-identity">
        <strong>{resume.name}</strong>
        <p>{[resumeEmail(resume.email), resume.mobile].filter(Boolean).join(' / ')}</p>
      </div>
      <p className="career-application">{COMPANY.NAME} / {COMPANY.SUPPORT_DEPARTMENT}</p>
    </header>

    <section aria-labelledby="career-overview">
      <div className="career-section-title" data-pdf-block data-pdf-keep-next>
        <h2 id="career-overview">경력 요약</h2>
        <span>{companies.length}개 회사, {projectsCount}개 프로젝트</span>
      </div>
      {companies.map((company, index) => <div className="career-overview-row" data-pdf-block key={index}>
        <p className="career-overview-date">{formatCareerPeriod(company.startDate, company.endDate)}</p>
        <div>
          <strong>{company.company}</strong>
          <p className="career-muted">{[company.part, company.position].filter(Boolean).join(' / ')}</p>
          {company.majorWork && <p>{company.majorWork}</p>}
        </div>
      </div>)}
      {!companies.length && <p data-pdf-block>등록된 경력 정보가 없습니다.</p>}
    </section>

    {companies.map((company, index) => <section className="career-company" key={index} aria-label={`${company.company} 경력`}>
      <header className="career-company-header" data-pdf-block data-pdf-keep-next={company.projects?.length ? true : undefined}>
        <p className="career-eyebrow">{String(index + 1).padStart(2, '0')} / PROFESSIONAL EXPERIENCE</p>
        <h2>{company.company}</h2>
        <p className="career-company-period">{formatCareerPeriod(company.startDate, company.endDate)}
          {careerDuration(company.startDate, company.endDate) && ` (${careerDuration(company.startDate, company.endDate)})`}
        </p>
        <p>{[company.part, company.position, company.rank].filter(value => value && value !== '없음').join(' / ')}</p>
        {company.majorWork && <p className="career-company-summary">{company.majorWork}</p>}
      </header>

      {(company.projects || []).map((project, projectIndex) => <section className="career-project" key={projectIndex}>
        <header className="career-project-header" data-pdf-block data-pdf-keep-next={textItems(project.work).length || project.technology || textItems(project.result).length ? true : undefined}>
          <h3>{project.title}</h3>
          <div className="career-project-periods">
            {projectPeriods(project).map(period => <p key={period.label}>
              <span>{period.label}</span> {period.dates}{period.duration && ` (${period.duration})`}
            </p>)}
          </div>
          {project.subject && <p className="career-project-subject">{project.subject}</p>}
        </header>
        <DetailList label="주요 개발 및 담당 업무" items={project.work} />
        {project.technology && <p className="career-technology" data-pdf-block>
          <strong>사용 기술</strong><span>{project.technology}</span>
        </p>}
        <DetailList label="성과 및 경험" items={project.result} />
      </section>)}
    </section>)}

    {research.length > 0 && <section className="career-research" aria-labelledby="career-research">
      <div className="career-section-title" data-pdf-block data-pdf-keep-next><h2 id="career-research">연구 과제</h2></div>
      {research.map((project, index) => <div className="career-research-item" data-pdf-block key={index}>
        <h3>{project.title}</h3>
        <p className="career-muted">{formatCareerPeriod(project.startDate, project.endDate)}</p>
        <p>{[project.organization, project.leadingInstitution].filter(Boolean).join(' / ')}</p>
      </div>)}
    </section>}
  </article>;
}


export default function CareerDescription() {
  const location = useLocation();
  const navigate = useNavigate();
  const resume = location.state?.resume;
  return <DocumentPreview title="경력기술서" documentKey={resume} appearanceKey={JSON.stringify(COMPANY)}
    fileName={documentFileName(resume?.name, '경력기술서')}
    actions={<button type="button" onClick={() => navigate('/resume', { state: { token: location.state?.token } })}>이력서로 돌아가기</button>}>
    {documentRef => <CareerDocument resume={resume} documentRef={documentRef} exportLayout />}
  </DocumentPreview>;
}
