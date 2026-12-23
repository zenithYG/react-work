import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { COMPANY } from '../constants/company';
import { documentFileName } from '../utils/companyTheme';
import DocumentPreview from './DocumentPreview';
import { IntroductionDocument } from './ApplicationDocuments';

export default function Introduction() {
  const location = useLocation();
  const navigate = useNavigate();
  const resume = location.state?.resume;
  return <DocumentPreview title="자기소개서" documentKey={resume} appearanceKey={JSON.stringify(COMPANY)} continuousExport
    fileName={documentFileName(resume?.name, '자기소개서')}
    actions={<button type="button" onClick={() => navigate('/resume', { state: { token: location.state?.token } })}>이력서로 돌아가기</button>}>
    {documentRef => <IntroductionDocument resume={resume} documentRef={documentRef} />}
  </DocumentPreview>;
}
