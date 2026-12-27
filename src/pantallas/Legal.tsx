import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
const CORREO = 'juanra.domenech@gmail.com';
export function Legal() {
  useEffect(() => { document.title = `${t.legal.titulo} · ${t.app}`; }, []);
  return <main className="hoja estrecha legal"><h1>{t.legal.titulo}</h1><p className="entradilla">Versión de pruebas. 27 de diciembre de 2026.</p>
    <h2>Quién responde</h2><p>Juan Ramón Doménech Casanova, creador de Tudons. Escríbele a <a href={`mailto:${CORREO}`}>{CORREO}</a>.</p>
    <h2>Condiciones de uso</h2><ul><li>Tienes que tener 14 años o más.</li><li>Tudons no es un servicio de emergencias. El GPS, la cobertura o la batería pueden fallar. Ante un accidente o un malestar, llama al 112.</li><li>No uses el móvil mientras pedaleas.</li><li>No se permiten insultos, acoso ni contenido ilegal. Los mensajes se pueden denunciar, y podemos borrar mensajes o cuentas.</li><li>Los cálculos y las horas previstas son estimaciones. No son un consejo médico.</li><li>Comparte el enlace solo con quien quieras que vea tu posición.</li></ul>
    <h2>Qué datos se guardan</h2><ul><li><b>En tu dispositivo:</b> tus eventos, tus salidas y tu perfil (peso, pulso y potencia).</li><li><b>En tu cuenta, solo si lo aceptas:</b> esos mismos datos, para verlos en todos tus dispositivos. Incluyen datos de salud. Solo los ves tú, y puedes retirarlos en Perfil.</li><li><b>Si conectas Garmin:</b> tus salidas en bici, con su archivo original, para que aparezcan en todos tus dispositivos. Pueden incluir el pulso. Solo las ves tú.</li><li><b>Si conectas WHOOP:</b> tu recuperación, sueño, esfuerzo y entrenos, que son datos de salud. Solo los ves tú, y se borran al desconectarlo.</li><li><b>En el servidor, si te registras:</b> tu número o tu correo, según cómo entres, tu nombre, los eventos que compartes o sigues y tus mensajes.</li><li><b>Si compartes tu posición:</b> solo la última, no el historial. Al terminar se conserva hasta que dejes de compartir el evento.</li></ul>
    <h2>Quién los ve</h2><p>Tu posición y el chat, solo las personas invitadas a ese evento. Nadie más ve tu número. No hay publicidad ni venta de datos.</p>
    <h2>Para qué y durante cuánto tiempo</h2><p>El número, el correo y el nombre sirven para darte acceso y prestarte el servicio que pides. La posición se trata con tu consentimiento, que retiras al pulsar Terminar. El chat se cierra 24 horas después del evento y deja de verse a los 30 días. Los datos se borran cuando el ciclista deja de compartir el evento o cuando borras tu cuenta.</p>
    <h2>Proveedores</h2><p>Google (Firebase y reCAPTCHA) gestiona el acceso, los SMS y la base de datos, que está en Bélgica. Los datos de acceso y la protección contra robots pueden tratarse en Estados Unidos. GitHub aloja la web y OpenFreeMap sirve los mapas; ambos reciben tu dirección IP.</p>
    <h2>Tus derechos</h2><p>Puedes borrar tu cuenta en <Link to="/perfil">Perfil</Link>. Para acceder a tus datos, corregirlos, llevártelos u oponerte, escribe al correo de arriba. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>
  </main>;
}
