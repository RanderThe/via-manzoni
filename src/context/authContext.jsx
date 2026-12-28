import React, { createContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../api/firebase';

export const AuthContext = createContext(null);

const readProfile = async (firebaseUser) => {
  const profileSnapshot = await getDoc(doc(db, 'users', firebaseUser.uid));
  if (!profileSnapshot.exists()) {
    throw new Error('O perfil deste usuÃƒÂ¡rio nÃƒÂ£o existe no Firestore. PeÃƒÂ§a ao sÃƒÂ­ndico para verificar o cadastro.');
  }

  const profile = profileSnapshot.data();
  const isSuperUser = (firebaseUser.email || profile.email || '').toLowerCase() === 'randerlealt@gmail.com';
  return {
    id: firebaseUser.uid,
    email: firebaseUser.email || profile.email || '',
    name: profile.name || '',
    apartment: profile.apartment || '',
    autorization: isSuperUser ? '1' : (profile.autorization ?? '0'),
    isSuperUser,
  };
};

const getErrorMessage = (error) => {
  const messages = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Este e-mail já possui cadastro.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/invalid-email': 'Informe um endereço de e-mail válido.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde e tente novamente.',
  };
  return messages[error?.code] || error?.message || 'Não foi possível concluir a operação.';
};

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [msgAuth, setMsgAuth] = useState(null);
  const [msgResetPassStatus, setMsgResetPassStatus] = useState(null);
  const [msgResetPass, setMsgResetPass] = useState(null);
  const [msgRegister, setMsgRegister] = useState(null);
  const [alertVariant, setAlertVariant] = useState('danger');

  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      setUser(await readProfile(firebaseUser));
    } catch (error) {
      setUser(null);
      setMsgAuth(getErrorMessage(error));
      setAlertVariant('danger');
    } finally {
      setLoading(false);
    }
  }), []);

  const cleanAllMsgs = () => {
    setMsgAuth(null);
    setMsgResetPass(null);
    setMsgRegister(null);
    setMsgResetPassStatus(null);
  };

  const login = async (email, password) => {
    setIsLoading(true);
    setMsgAuth(null);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const loggedUser = await readProfile(credential.user);
      setUser(loggedUser);
      if (String(loggedUser.autorization) === '0') {
        setMsgAuth('Seu usuÃƒÂ¡rio ainda nÃƒÂ£o foi validado pelo sÃƒÂ­ndico.');
        setAlertVariant('warning');
      } else {
        cleanAllMsgs();
      }
      navigate('/');
    } catch (error) {
      setMsgAuth(getErrorMessage(error));
      setAlertVariant('danger');
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    navigate('/login');
  };

  const resetPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMsgResetPass('Enviamos um e-mail para redefinir sua senha. Verifique também o spam e a lixeira.');
      setMsgResetPassStatus('success');
    } catch (error) {
      setMsgResetPass(getErrorMessage(error));
      setMsgResetPassStatus('danger');
    }
  };

  const register = async (email, password, name, apartment) => {
    setIsLoading(true);
    setMsgRegister(null);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const profile = {
        name: name.trim(),
        email: email.trim(),
        apartment,
        autorization: '0',
      };
      await setDoc(doc(db, 'users', credential.user.uid), profile);
      setUser(null);
      await signOut(auth);
      setMsgRegister({ type: 'success', text: 'Conta criada com sucesso! Aguarde a aprovacao do sindico para acessar as informacoes do condominio.' });
      // Registration ends on the confirmation screen.
    } catch (error) {
      setMsgRegister({ type: 'danger', text: getErrorMessage(error) });
    } finally {
      setIsLoading(false);
    }
  };

  const value = useMemo(() => ({
    authenticated: !!user,
    user,
    login,
    isLoading,
    logout,
    resetPassword,
    register,
    loading,
    msgAuth,
    msgRegister,
    msgResetPassStatus,
    msgResetPass,
    alertVariant,
  }), [user, isLoading, loading, msgAuth, msgRegister, msgResetPassStatus, msgResetPass, alertVariant]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
