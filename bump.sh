#!/bin/sh
# يُشغَّل قبل كل رفع: يعطي النسخة رقماً جديداً ليحدّث الموقع نفسه عند المستخدمين
B=$(date +%Y%m%d%H%M%S)
sed -i "s/^const BUILD=\"[0-9]*\";/const BUILD=\"$B\";/; s#from \"./i18n.js?v=[0-9]*\"#from \"./i18n.js?v=$B\"#" index.html
printf '{"build": "%s"}\n' "$B" > version.json
echo "$B"
