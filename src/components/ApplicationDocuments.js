import React from 'react';
import { COMPANY } from '../constants/company';
import { calculateKoreanAge } from '../utils/dateUtils';
import { formatCareerPeriod, projectPeriods, textItems, careerDuration } from '../utils/careerDescription';
import { companyTheme } from '../utils/companyTheme';
import { resumeEmail } from '../utils/resumeContact';
import avatar from '../images/yg.jpg';
import './ApplicationDocuments.css';

function ApplicationHeader({ title, resume, company, photo }) {
  return <header className="application-header" data-pdf-block>
    <div className="application-header-top">
      <div><p className="career-eyebrow">{title === '이력서' ? 'RESUME' : 'COVER LETTER'}</p><h1>{title}</h1></div>
      <div className="application-brand">
        {company.LOGO && <div className="application-logo"><img src={company.LOGO} alt={company.NAME} /></div>}
        <p className="application-company-name">{company.NAME}</p>
        <p>{company.SUPPORT_DEPARTMENT} 지원</p>
      </div>
    </div>
    <div className="application-person">
      <div>
        <strong className="application-name">{resume.name}</strong>
        {title === '이력서' && <p>{[resume.chineseCharacter, resume.birthday && `${resume.birthday} (만 ${calculateKoreanAge(resume.birthday)}세)`].filter(Boolean).join(' / ')}</p>}
        {resume.email && <p>{resumeEmail(resume.email)}</p>}
        {resume.mobile && <p>{resume.mobile}</p>}
      </div>
      {photo && <img className="application-photo" src={avatar} alt={`${resume.name || '지원자'} 증명사진`} width="96" height="128" />}
    </div>
  </header>;
}

function DocumentSection({ title, children, empty = false }) {
  if (empty) return null;
  return <section className="application-section">
    <div className="career-section-title" data-pdf-block data-pdf-keep-next><h2>{title}</h2></div>
    {children}
  </section>;
}

function Lines({ items }) {
  return <ul className="application-lines">{textItems(items).map((item, index) => <li data-pdf-block key={index}>{item}</li>)}</ul>;
}

export function ResumeDocument({ resume, documentRef, company = COMPANY }) {
  const schools = resume.schoolInfo || [];
  const education = resume.educationInfo || [];
  const licenses = resume.licenseInfo || [];
  const companies = resume.workingExperience || [];
  const research = resume.researchProject || [];
  const military = resume.militaryInfo;
  return <article ref={documentRef} className="career-document application-document" data-pdf-export="true" style={companyTheme(company)} aria-label="이력서 원문">
    <ApplicationHeader title="이력서" resume={resume} company={company} photo />
    <DocumentSection title="핵심 역량" empty={!textItems(resume.executiveSummary).length}><Lines items={resume.executiveSummary} /></DocumentSection>
    <DocumentSection title="학력정보" empty={!schools.length}>
      {schools.map((item, index) => <div className="application-row" data-pdf-block key={index}>
        <p className="career-muted">{formatCareerPeriod(item.startDate, item.endDate, true)}</p>
        <div><h3>{item.school} <span>({item.endType})</span></h3><p>{[item.type, item.major].filter(Boolean).join(' / ')}</p>
          {item.entireRating && <p className="career-muted">졸업학점: {item.entireRating}{item.majorRating && `, 전공학점: ${item.majorRating}`}</p>}
        </div>
      </div>)}
    </DocumentSection>
    <DocumentSection title="교육" empty={!education.length}>
      {education.map((item, index) => <div className="application-record" key={index}>
        <div data-pdf-block data-pdf-keep-next={item.contents ? true : undefined}><h3>{item.title}</h3><p className="career-muted">{[item.organization, item.period].filter(Boolean).join(' / ')}</p></div>
        {item.contents && <p data-pdf-block>{item.contents}</p>}
      </div>)}
    </DocumentSection>
    <DocumentSection title="자격증" empty={!licenses.length}>
      {licenses.map((item, index) => <div className="application-row" data-pdf-block key={index}>
        <p className="career-muted">{item.date}</p>
        <div><h3>{item.name}</h3><p>{item.organization}{item.licenseNumber && ` / ${item.licenseNumber}`}</p></div>
      </div>)}
    </DocumentSection>
    <DocumentSection title="병역정보" empty={!military}>
      {military && <div className="application-row" data-pdf-block>
        <p className="career-muted">{formatCareerPeriod(military.startDate, military.endDate, true)}</p>
        <div><h3>{[military.militaryExperience, military.discharger].filter(Boolean).join(' / ')}</h3>
          <p>{[military.type, military.position, military.rank].filter(Boolean).join(' / ')}</p></div>
      </div>}
    </DocumentSection>
    <DocumentSection title="경력" empty={!companies.length}>
      {companies.map((item, index) => <section className="career-company" key={index}>
        <header className="career-company-header" data-pdf-block data-pdf-keep-next={item.projects?.length ? true : undefined}>
          <h2>{item.company}</h2>
          <p className="career-company-period">{formatCareerPeriod(item.startDate, item.endDate, true)} ({careerDuration(item.startDate, item.endDate)})</p>
          <p>{[item.part, item.position, item.rank].filter(value => value && value !== '없음').join(' / ')}</p>
          {item.businessInfo && <p className="career-muted">{item.businessInfo}</p>}
          {item.majorWork && <p className="career-company-summary">{item.majorWork}</p>}
        </header>
        {(item.projects || []).map((project, projectIndex) => <section className="career-project" key={projectIndex}>
          <header className="career-project-header" data-pdf-block data-pdf-keep-next={textItems(project.work).length || project.technology || textItems(project.result).length ? true : undefined}>
            <h3>{project.title}</h3>
            <div className="career-project-periods">{projectPeriods(project, true).map(period => <p key={period.label}><span>{period.label}</span> {period.dates}{period.duration && ` (${period.duration})`}</p>)}</div>
            {project.subject && <p className="career-project-subject">{project.subject}</p>}
          </header>
          <div className="career-detail"><Lines items={project.work} /></div>
          {(project.technology || project.workPercent) && <p className="application-project-meta" data-pdf-block>
            {project.technology && <><strong>사용 기술</strong><span>{project.technology}</span></>}
            {project.workPercent && <><strong>기여도</strong><span>{project.workPercent}</span></>}
          </p>}
          {textItems(project.result).length > 0 && <div className="career-detail"><h4 data-pdf-block data-pdf-keep-next>성과 및 경험</h4><Lines items={project.result} /></div>}
        </section>)}
      </section>)}
    </DocumentSection>
    <DocumentSection title="연구개발 과제" empty={!research.length}>
      {research.map((item, index) => <div className="application-record" data-pdf-block key={index}>
        <h3>{item.title}</h3><p className="career-muted">{formatCareerPeriod(item.startDate, item.endDate, true)}</p>
        <p>{[item.organization, item.leadingInstitution].filter(Boolean).join(' / ')}</p>
        <p>과제번호: {item.number}, 연구관리번호: {item.researchNumber}, 참여율: {item.percent}</p>
      </div>)}
    </DocumentSection>
  </article>;
}

function currentApplicationText(text, introduction, company) {
  if (typeof text !== 'string') return '';
  const previousCompany = introduction?.company;
  return typeof previousCompany === 'string' && previousCompany.trim() && company.NAME
    ? text.split(previousCompany).join(company.NAME)
    : text;
}

export function IntroductionDocument({ resume, documentRef, company = COMPANY }) {
  const contents = Array.isArray(resume.Introduction?.contents) ? resume.Introduction.contents : [];
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  return <article ref={documentRef} className="career-document application-document introduction-document" data-pdf-export="true" style={companyTheme(company)} aria-label="자기소개서 원문">
    <ApplicationHeader title="자기소개서" resume={resume} company={company} />
    {contents.map((item, index) => {
      const paragraphs = currentApplicationText(item.content, resume.Introduction, company).split(/\r?\n/).filter(text => text.trim());
      return <section className="introduction-section" key={index}>
        <header className="introduction-heading" data-pdf-block data-pdf-keep-next={paragraphs.length ? true : undefined}>
          <span>{String(index + 1).padStart(2, '0')}</span>{item.title && <h2>{currentApplicationText(item.title, resume.Introduction, company)}</h2>}
        </header>
        {paragraphs.map((paragraph, paragraphIndex) => <p data-pdf-block key={paragraphIndex}>{paragraph}</p>)}
      </section>;
    })}
    {!contents.length && <p className="application-empty" data-pdf-block>등록된 자기소개서가 없습니다.</p>}
    <footer className="application-confirmation" data-pdf-block>
      <p>위 작성한 내용은 사실과 다름없음을 확인합니다.</p><p>{today}</p><strong>지원자: {resume.name}</strong>
    </footer>
  </article>;
}
