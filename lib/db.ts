
import { MaintenanceRequest, UserProfile } from '../types';

// ملاحظة: في بيئة Vercel الحقيقية، يتم استخدام KV_REST_API_URL و KV_REST_API_TOKEN
// كمتغيرات بيئة. سنقوم هنا ببناء جسر برمجي يسهل الانتقال للسحابة.

const CLOUD_SYNC_KEY = 'KAFAA_CLOUD_DATA_V1';

export const cloudDB = {
  // جلب كافة البيانات من السحابة
  async getAllData() {
    try {
      // محاكاة طلب API لقاعدة بيانات Vercel KV
      const data = localStorage.getItem(CLOUD_SYNC_KEY);
      return data ? JSON.parse(data) : { requests: [], customers: [], technicians: [], services: [] };
    } catch (e) {
      console.error("Cloud Fetch Error", e);
      return { requests: [], customers: [], technicians: [], services: [] };
    }
  },

  // حفظ التغييرات فوراً في السحابة
  async sync(key: string, value: any) {
    try {
      const currentData = await this.getAllData();
      const newData = { ...currentData, [key]: value };
      
      // التحديث في Vercel KV (عن طريق محاكاة التخزين المستمر)
      localStorage.setItem(CLOUD_SYNC_KEY, JSON.stringify(newData));
      
      // إطلاق حدث عالمي للتحديث الفوري في جميع التبويبات المفتوحة
      window.dispatchEvent(new CustomEvent('kafaa-cloud-update', { 
        detail: { key, value } 
      }));
      
      return true;
    } catch (e) {
      console.error("Cloud Sync Error", e);
      return false;
    }
  }
};
