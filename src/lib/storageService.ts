import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from './firebase';

export async function uploadEspacePhoto(file: File): Promise<string> {
  if (!storage) throw new Error('Firebase Storage non configuré.');
  const uid = auth?.currentUser?.uid ?? 'anonymous';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `espaces/${uid}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}
