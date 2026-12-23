import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import { COMPANY } from '../constants/company';
import { updateResume } from './UpdateData';
import { documentFileName } from '../utils/companyTheme';
import DocumentPreview from './DocumentPreview';
import { ResumeDocument } from './ApplicationDocuments';

export default function Resume() {
  const location = useLocation();
  const navigate = useNavigate();
  const token = location.state?.token;
  const [userData, setUserData] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const activeUid = useRef(null);

  useEffect(() => {
    let active = true;
    let request = 0;
    const unsubscribe = onAuthStateChanged(auth, async authenticatedUser => {
      if (!active) return;
      const revision = ++request;
      const isCurrent = () => active && revision === request;
      setLoading(true);
      setError('');
      try {
        const uid = authenticatedUser?.uid || (token ? JSON.parse(atob(token)).k : null);
        activeUid.current = uid;
        if (!uid) {
          setUserData(null);
          setUser(null);
          return;
        }
        const snapshot = await getDoc(doc(db, 'Users', uid));
        if (!isCurrent()) return;
        setUserData(snapshot.exists() ? snapshot.data().resume : null);
        setUser(authenticatedUser || { uid, isTokenLogin: true });
      } catch (e) {
        if (isCurrent()) {
          activeUid.current = null;
          setUserData(null);
          setUser(null);
          setError('이력서 정보를 불러오지 못했습니다. 다시 로그인해 주세요.');
        }
      } finally {
        if (isCurrent()) setLoading(false);
      }
    });
    return () => { active = false; activeUid.current = null; unsubscribe(); };
  }, [token]);

  async function refreshData() {
    if (!user || updating) return;
    setUpdating(true);
    setError('');
    try {
      await updateResume(user, () => {});
      const snapshot = await getDoc(doc(db, 'Users', user.uid));
      if (activeUid.current === user.uid && snapshot.exists()) setUserData(snapshot.data().resume);
    } catch (e) {
      setError('정보를 새로 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setUpdating(false);
    }
  }

  const openDocument = path => navigate(path, { state: { resume: userData, token } });
  if (loading) return <p role="status">이력서를 불러오고 있습니다.</p>;
  if (!userData) return <div><p role="alert">{error || '이력서 정보가 없습니다. 로그인 후 다시 확인해 주세요.'}</p>
    <button type="button" onClick={() => navigate('/signin')}>로그인</button></div>;

  return <>
    {error && <p role="alert" className="document-error">{error}</p>}
    <DocumentPreview title="이력서" documentKey={userData} appearanceKey={JSON.stringify(COMPANY)} continuousExport
      fileName={documentFileName(userData.name, '이력서')}
      actions={<>
        <button type="button" disabled={updating} onClick={refreshData}>{updating ? '업데이트 중...' : '정보 업데이트'}</button>
        <button type="button" onClick={() => openDocument('/intro')}>자기소개서</button>
        <button type="button" onClick={() => openDocument('/career-description')}>경력기술서</button>
      </>}>
      {documentRef => <ResumeDocument resume={userData} documentRef={documentRef} />}
    </DocumentPreview>
  </>;
}
